# TACT'HIIT

> Tu choisis tes paramètres, TACT'HIIT construit ton circuit. Tu n'as plus qu'à t'entraîner.

Application web progressive (PWA) de circuit training / HIIT pour sportifs réguliers : génération algorithmique de séances, préparation et personnalisation du circuit, lecteur de séance avec chronomètre fiable, sauvegarde et partage par lien.

## Démarrage

Prérequis : Node.js ≥ 20.

```bash
npm install
npm run dev          # http://localhost:3000 (sans service worker)
npm test             # tests du moteur, du chronomètre, du partage (via scripts/vitest.mjs, cf. note Windows)
npm run typecheck    # TypeScript
npm run lint
npm run build && npm start   # version de production (PWA + hors ligne actifs)
```

> Windows : lancer les tests avec `npm test` plutôt que `npx vitest`. Un terminal ouvert en `c:\…` (minuscule) fait charger Vitest deux fois ; le script normalise la lettre de lecteur.

Aucune configuration n'est requise : l'application fonctionne en **mode local** (données dans le navigateur, sans compte).

### Tester sur un téléphone

- **Même Wi-Fi** : `npm run build && npx next start -H 0.0.0.0`, puis ouvrir `http://<IP-du-PC>:3000`. L'interface fonctionne, mais le navigateur réserve le service worker (hors ligne, installation) et le maintien de l'écran allumé aux contextes sécurisés (HTTPS ou `localhost`).
- **Câble USB (Android + Chrome)** : activer le débogage USB sur le téléphone, ouvrir `chrome://inspect/#devices` sur le PC, *Port forwarding* `3000 → localhost:3000`. Sur le téléphone, ouvrir `http://localhost:3000` : toutes les fonctions PWA sont actives.
- **Déploiement Vercel** : HTTPS automatique, recommandé pour l'installation sur l'écran d'accueil.

## Architecture

```
src/
  app/                 Routes Next.js (App Router) — fines, elles montent une vue de features/
  components/          Design system : ui/ (Button, Card, Input, Slider, Modal…), brand/ (logo),
                       layout/ (navigation, en-têtes), exercise/, workout/ (TimerDisplay, WorkoutCard)
  features/            Écrans et logique par domaine
    generator/         Formulaire de génération + liaison au moteur
    workout/           Préparation de séance + operations.ts (édition pure et testée)
    player/            engine.ts (chronomètre pur) + usePlayer.ts + écran d'entraînement
    library/ saved/ profile/ admin/ share/ home/
  generator/           MOTEUR DE GÉNÉRATION — TypeScript pur, sans React ni navigateur
  data/                Bibliothèque native (≈ 70 exercices) et référentiels (muscles, matériel…)
  stores/              État persistant local (zustand + localStorage)
  services/            Audio, voix, partage, Supabase (client + dépôts)
  hooks/               useWakeLock
  lib/                 Identifiants, codec de partage
  types/               Modèle de domaine
tests/                 Vitest : moteur, scénarios qualité, durée, édition, chronomètre, partage
supabase/migrations/   Schéma PostgreSQL + règles RLS
docs/DESIGN_SYSTEM.md  Charte graphique « Dark Performance » : tokens, composants, règles
public/sw.js           Service worker
```

### Choix techniques

| Choix | Pourquoi |
| --- | --- |
| Next.js 16 + React 19 + TypeScript + Tailwind 4 | Demandé ; toutes les pages sont pré-rendues en statique → idéal pour le cache hors ligne et Vercel. |
| **Local-first** (zustand + localStorage) | Découverte sans inscription, fonctionnement hors ligne, aucune configuration. Supabase se branche derrière l'interface `WorkoutRepository`. |
| Composants « navigateur uniquement » (`use(browser())`) | Les données vivent dans le navigateur : on évite les écarts d'hydratation. |
| Service worker écrit à la main | Pas de dépendance fragile au bundler ; stratégies explicites (réseau d'abord pour les pages, cache d'abord pour les ressources hachées). |
| Web Audio pour les bips | Aucun fichier son à charger, fonctionne hors ligne. |
| Partage encodé dans le lien (`/partage#s=…`) | Fonctionne immédiatement, sans serveur ni compte ; le fragment `#` n'est jamais transmis au serveur. Avec Supabase : lien court `/partage?id=…`. |

## Design system

Charte « Dark Performance » centralisée : toutes les valeurs (couleurs, typographie Sora / Inter, rayons, ombres, durées d'animation) sont des tokens dans [`src/app/globals.css`](src/app/globals.css) ; les composants de `src/components/` les appliquent. Documentation complète, y compris les états visuels de l'écran d'entraînement : **[docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)**.

## Le moteur de génération (`src/generator`)

Moteur **déterministe** (aucune IA générative) : une même graine produit toujours le même circuit.

1. **Contraintes dures** (les seules interdictions) : matériel indisponible, exercices exclus, désactivés, incompatibles avec le type de séance ou la structure (en alternance, B ≠ A et pas une variante de A). Si le circuit est impossible, le moteur explique pourquoi et propose des ajustements applicables en un clic.
2. **Structure** (`duration.ts`) : choix du couple (exercices, rounds) qui approche la durée cible. Dépassement léger accepté (≈ +10 %), pas de repos après le dernier exercice d'un round. Mesuré : 95 % à 113 % de la cible sur toute la matrice durées × formats.
3. **Construction** : chaque position est remplie par tirage pondéré (softmax) parmi les candidats notés par `scoreStep`, qui analyse **tout le circuit déjà construit** :
   adéquation au type · cohérence avec l'intensité (écart local et moyenne du circuit) · répétition musculaire (deux exercices précédents) · enchaînements cardio · fatigue accumulée par muscle avec récupération progressive · impact articulaire (budget moyen, jamais trois réceptions lourdes d'affilée) · diversité des mouvements et des familles de variantes · composition visée par catégorie.
4. **Sélection** : 24 circuits candidats, évaluation globale (`evaluateCircuit`, y compris la transition fin → début), le meilleur est retenu.

Les pondérations par intensité et par type de séance sont regroupées dans `profiles.ts` : on ajuste le comportement sans toucher à l'algorithme. Exemple : en intense, la répétition musculaire pèse 0,35 contre 1,3 en modérée, et deux exercices très cardio consécutifs sont favorisés au lieu d'être pénalisés.

**Régénération** : les exercices modifiés à la main sont verrouillés et conservés à leur place ; l'utilisateur choisit entre « garder mes modifications » et « tout régénérer ».

## Le chronomètre (`src/features/player/engine.ts`)

Aucun `setInterval` qui décrémente un compteur : l'état mémorise **l'horodatage de début de phase**, et le temps restant est toujours recalculé depuis l'horloge réelle. Au retour d'arrière-plan, `tick(now)` franchit exactement les phases écoulées (une seule annonce, la dernière). Pause, reprise, saut avant/arrière, passage de round et fin de séance sont des fonctions pures testées. La session est sauvegardée et peut être reprise après un rechargement de page ou une interruption.

Limites assumées : en arrière-plan, les navigateurs mobiles ralentissent ou suspendent les scripts. Le temps reste juste au retour, mais les bips peuvent être retardés ou absents. Le maintien de l'écran allumé (Wake Lock) dépend du navigateur.

## Supabase (étape suivante)

1. Créer un projet, exécuter `supabase/migrations/0001_init.sql`.
2. Copier `.env.example` en `.env.local` et renseigner l'URL et la clé `anon`.
3. Passer un compte administrateur : `update profiles set role = 'admin' where id = '<uuid>';`

Déjà prêts : `services/supabase/client.ts`, `services/workouts/supabase.ts` (dépôt de séances) et le partage via `shared_workouts`, avec repli automatique sur le lien autonome. À faire : écran de connexion, synchronisation locale ↔ distante, import de la bibliothèque native en base (script de seed depuis `src/data/exercises.ts`).

Sécurité : RLS sur toutes les tables (séances privées par utilisateur, bibliothèque native modifiable seulement par `role = 'admin'`, partages lisibles sans compte). La clé `service_role` ne doit jamais être exposée côté client.
