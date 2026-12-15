-- TACT'HIIT — schéma initial (Supabase / PostgreSQL)
-- Principes :
--  * identifiants stables (text) pour la bibliothèque, uuid pour les données utilisateur ;
--  * chaque élément de séance conserve une copie figée de l'exercice (exercise_snapshot) :
--    une séance ancienne reste intacte même si la bibliothèque évolue ;
--  * RLS activée partout : un utilisateur ne voit que ses données ; la bibliothèque native
--    n'est modifiable que par les administrateurs ; les partages sont lisibles sans compte.

create extension if not exists "pgcrypto";

-- ───────────── Utilisateurs ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Création automatique du profil à l'inscription.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── Référentiels ─────────────
create table public.muscle_groups (
  id text primary key,
  label text not null,
  zone text not null check (zone in ('bas', 'haut', 'tronc'))
);

create table public.equipment (
  id text primary key,
  label text not null,
  native boolean not null default false
);

-- ───────────── Bibliothèque d'exercices ─────────────
create table public.exercises (
  id text primary key,                       -- slug stable, ex. 'burpees'
  name text not null,
  description text not null default '',
  category text not null check (category in ('cardio','full_body','haut_du_corps','bas_du_corps','abdos','mobilite')),
  pattern text not null,
  cardio smallint not null check (cardio between 1 and 5),
  impact smallint not null check (impact between 1 and 5),
  difficulty smallint not null check (difficulty between 1 and 5),
  fatigue smallint not null check (fatigue between 1 and 5),
  variant_of text references public.exercises (id) on delete set null,
  image_url text,
  video_url text,
  active boolean not null default true,
  -- null = exercice natif ; sinon exercice personnalisé de cet utilisateur
  owner_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercises_owner_idx on public.exercises (owner_id);

create table public.exercise_muscles (
  exercise_id text references public.exercises (id) on delete cascade,
  muscle_id text references public.muscle_groups (id),
  role text not null check (role in ('primary', 'secondary')),
  primary key (exercise_id, muscle_id)
);

create table public.exercise_equipment (
  exercise_id text references public.exercises (id) on delete cascade,
  equipment_id text references public.equipment (id),
  primary key (exercise_id, equipment_id)
);

-- ───────────── Séances ─────────────
create table public.workouts (
  id text primary key,                       -- identifiant généré côté client (mode hors ligne)
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  structure text not null check (structure in ('circuit', 'alternance')),
  rounds smallint not null check (rounds between 1 and 20),
  round_rest smallint not null default 45,
  favorite boolean not null default false,
  params jsonb,                              -- paramètres du générateur (reproductibilité)
  seed bigint,
  imported_from text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workouts_user_idx on public.workouts (user_id, updated_at desc);

create table public.workout_items (
  id uuid primary key default gen_random_uuid(),
  workout_id text not null references public.workouts (id) on delete cascade,
  position smallint not null,
  exercise_id text not null,                 -- pas de FK : l'exercice peut avoir été supprimé
  exercise_snapshot jsonb not null,          -- copie figée des caractéristiques
  work_sec smallint not null,
  rest_sec smallint not null,
  role text not null default 'main' check (role in ('main', 'alternate')),
  locked boolean not null default false,
  custom_timing boolean not null default false
);
create index workout_items_workout_idx on public.workout_items (workout_id, position);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id text references public.workouts (id) on delete set null,
  name text not null,
  completed_at timestamptz not null default now(),
  duration_sec integer not null,
  rounds smallint not null,
  completed boolean not null default true
);

create table public.favorites (
  user_id uuid references auth.users (id) on delete cascade,
  workout_id text references public.workouts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, workout_id)
);

-- Partage : la séance est stockée encodée (même format que le lien autonome), indépendante de l'originale.
create table public.shared_workouts (
  slug text primary key default encode(gen_random_bytes(6), 'hex'),
  owner_id uuid references auth.users (id) on delete set null default auth.uid(),
  name text not null,
  payload text not null check (length(payload) < 20000),
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- ───────────── Sécurité (RLS) ─────────────
alter table public.profiles enable row level security;
alter table public.muscle_groups enable row level security;
alter table public.equipment enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_muscles enable row level security;
alter table public.exercise_equipment enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_items enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.favorites enable row level security;
alter table public.shared_workouts enable row level security;

-- Profils : chacun lit et modifie le sien (sans pouvoir s'attribuer le rôle admin).
create policy "profil lisible par son propriétaire" on public.profiles for select using (id = auth.uid());
create policy "profil modifiable par son propriétaire" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Référentiels : lecture publique, écriture admin.
create policy "lecture publique" on public.muscle_groups for select using (true);
create policy "écriture admin" on public.muscle_groups for all using (public.is_admin()) with check (public.is_admin());
create policy "lecture publique" on public.equipment for select using (true);
create policy "écriture admin" on public.equipment for all using (public.is_admin()) with check (public.is_admin());

-- Exercices : natifs lisibles par tous, personnalisés par leur propriétaire.
create policy "lecture exercices" on public.exercises for select using (owner_id is null or owner_id = auth.uid());
create policy "natifs : admin uniquement" on public.exercises for all
  using (owner_id is null and public.is_admin()) with check (owner_id is null and public.is_admin());
create policy "perso : propriétaire" on public.exercises for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "lecture" on public.exercise_muscles for select using (
  exists (select 1 from public.exercises e where e.id = exercise_id and (e.owner_id is null or e.owner_id = auth.uid())));
create policy "écriture" on public.exercise_muscles for all using (
  exists (select 1 from public.exercises e where e.id = exercise_id and ((e.owner_id is null and public.is_admin()) or e.owner_id = auth.uid())));
create policy "lecture" on public.exercise_equipment for select using (
  exists (select 1 from public.exercises e where e.id = exercise_id and (e.owner_id is null or e.owner_id = auth.uid())));
create policy "écriture" on public.exercise_equipment for all using (
  exists (select 1 from public.exercises e where e.id = exercise_id and ((e.owner_id is null and public.is_admin()) or e.owner_id = auth.uid())));

-- Séances privées.
create policy "séances : propriétaire" on public.workouts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "éléments : propriétaire" on public.workout_items for all
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid()));
create policy "historique : propriétaire" on public.workout_sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "favoris : propriétaire" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Partages : lecture par lien sans compte ; création par un utilisateur connecté.
create policy "partage lisible par lien" on public.shared_workouts for select
  using (expires_at is null or expires_at > now());
create policy "partage créé par un utilisateur connecté" on public.shared_workouts for insert
  with check (auth.uid() is not null and owner_id = auth.uid());
create policy "partage supprimé par son auteur" on public.shared_workouts for delete using (owner_id = auth.uid());
