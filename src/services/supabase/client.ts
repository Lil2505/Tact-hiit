import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase côté navigateur.
 * Seules l'URL du projet et la clé publique « anon » sont utilisées ici : elles sont conçues pour
 * être exposées, la sécurité reposant sur les règles RLS (voir supabase/migrations).
 * La clé service_role ne doit JAMAIS être préfixée NEXT_PUBLIC_ ni importée côté client.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey);
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) client = createClient(url!, anonKey!, { auth: { persistSession: true } });
  return client;
}
