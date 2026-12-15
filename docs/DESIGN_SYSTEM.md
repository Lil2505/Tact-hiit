# TACT'HIIT — Design system « Dark Performance »

Référence unique de l'identité visuelle. **Source de vérité des valeurs : [`src/app/globals.css`](../src/app/globals.css)** (bloc `@theme`).
Chaque token y est à la fois une variable CSS et une classe Tailwind : `--color-surface` → `bg-surface`, `--radius-lg` → `rounded-lg`, `--text-title` → `text-title`.

> Règle d'or : on **réutilise un composant** existant ; on n'écrit pas de couleur, de rayon ou de taille de texte en dur.
> La palette Tailwind par défaut est désactivée (`--color-*: initial`) : une classe comme `bg-blue-500` ne produit rien.

---

## 1. Couleurs

| Token | Valeur | Classe | Usage |
|---|---|---|---|
| `--color-background` | `#101820` | `bg-background` | Fond de l'application |
| `--color-surface` | `#1C2932` | `bg-surface` | Cartes, champs, listes |
| `--color-surface-elevated` | `#263744` | `bg-surface-elevated` | Boutons secondaires, éléments au-dessus d'une carte |
| `--color-primary` | `#38C99A` | `bg-primary` / `text-primary` | Action principale, sélection, progression, état actif, validation |
| `--color-primary-dark` | `#19382F` | `bg-primary-dark` | Fond d'un élément sélectionné, phase « Transition » |
| `--color-text` | `#F4F6F5` | `text-text` | Texte principal |
| `--color-text-secondary` | `#AAB8C6` | `text-text-secondary` | Texte secondaire, icônes inactives |
| `--color-border` | `#34434F` | `border-border` | Bordures (souvent à 50–70 % : `border-border/50`) |
| `--color-warning` | `#F2A65A` | `text-warning` | Phase de préparation, avertissements, favoris |
| `--color-danger` | `#EF6461` | `text-danger` | Actions destructives uniquement |

Dérivés fonctionnels (mêmes teintes, pas de nouvelle couleur) : `on-primary` (texte sur menthe), `text-tertiary` (métadonnées), `primary-hover`, `scrim` (voile des modales).

**Menthe avec parcimonie** : au plus une action primaire par écran. Pas de dégradé décoratif (seul usage : remplissage de la piste du curseur).

## 2. Typographie

- **Sora** (`font-display`) : titres (`h1`–`h3` par défaut), logo, chiffres importants, chronomètre.
- **Inter** (`font-sans`, défaut) : texte courant, boutons, navigation.
- Chiffres qui changent : classe `tabular` (chasse fixe, pas de « saut »).

| Classe | Taille | Usage |
|---|---|---|
| `text-display` | 40 px | Accroche d'accueil, fin de séance |
| `text-title` | 28 px | Titre d'écran (`PageHeader`) |
| `text-metric` | 44 px | Chiffre clé (durée estimée) |
| `text-heading` | 18 px | Titre de carte / modale |
| `text-body` | 15 px | Texte courant |
| `text-small` | 13 px | Informations secondaires |
| `text-overline` + `eyebrow` | 11 px | Étiquette de section en capitales (`SectionHeader`, `Field`) |

> `eyebrow` (et non `overline`) : `overline` est déjà un utilitaire Tailwind (`text-decoration`).

## 3. Espacements, rayons, ombres, mouvement

- Grille 4/8 px : `1` (4), `2` (8), `3` (12), `4` (16), `6` (24), `8` (32).
- Rayons : `rounded-sm` 8 (badges, puces, vignettes) · `rounded-md` 12 (boutons, champs) · `rounded-lg` 16 (cartes) · `rounded-xl` 20 (modales).
- Ombres limitées : `shadow-card` (liseré), `shadow-float` (modales, toasts), `shadow-primary` (bouton principal de l'écran).
- Animations 150–220 ms : `animate-enter` 200, `animate-sheet` 220, `animate-fade` 160, `animate-phase` 220 ; transitions 160 ms par défaut. `prefers-reduced-motion` les neutralise globalement.
- Zones tactiles ≥ 40 px (48 px pour les actions courantes, 64 px pendant l'effort).

## 4. Logo

[`src/components/brand/Logo.tsx`](../src/components/brand/Logo.tsx) — logo typographique, version claire pour fonds sombres.

- `Logo variant="horizontal"` : monogramme + « TACT’HIIT » (apostrophe menthe).
- `Logo variant="compact"` / `Monogram` : « TH », barre du H en menthe.
- `Wordmark` : texte seul.
- Icônes PWA et fichiers SVG (`public/brand/`) générés par `npm run icons` à partir de la même géométrie (`MONOGRAM`).

## 5. Composants

Tous les composants appliquent déjà la charte : les utiliser plutôt que recomposer des classes.

| Composant | Fichier | Notes |
|---|---|---|
| `Button`, `ButtonLink`, `IconButton` | `ui/Button.tsx` | `variant` primary / secondary / tertiary / danger ; `size` sm 40 · md 48 · lg 56 · xl 64 ; `align="start"` pour les listes d'actions |
| `Card`, `SectionHeader`, `CardList`, `EmptyState` | `ui/Card.tsx` | `padding`, `interactive` |
| `Badge` | `ui/Badge.tsx` | `tone` neutral / primary / warning / danger / outline |
| `Input`, `Textarea`, `SearchInput`, `Select`, `Label` | `ui/Input.tsx` | 48 px, focus menthe, 16 px (pas de zoom iOS) |
| `Slider` | `ui/Slider.tsx` | repères cliquables (`marks`) |
| `ProgressBar`, `ScoreMeter` | `ui/ProgressBar.tsx` | menthe = progression |
| `Chip`, `SelectTile`, `Segmented`, `Stepper`, `StepperField`, `Toggle`, `Field` | `ui/controls.tsx` | sélection = bordure + fond `primary-dark` + texte menthe |
| `Modal`, `ConfirmModal` | `ui/Modal.tsx` | ancrée en bas sur mobile, centrée ≥ 640 px |
| `toast` / `Toaster` | `ui/toast.tsx` | retour d'action |
| `ExerciseThumb`, `ExerciseCard`, `ExerciseSelector`, `ExerciseDetail` | `exercise/` | vignettes monochromes, icônes de catégorie (`icons.tsx`) |
| `WorkoutCard`, `TimerDisplay` | `workout/` | |
| `BottomNavigation`, `SideNavigation`, `AppShell` | `layout/` | 4 entrées : Accueil, Exercices, Séances, Profil |
| `Page`, `PageHeader`, `ActionBar`, `PageSkeleton` | `layout/PageHeader.tsx` | largeur par écran (`sm`…`xl`) |

`cn()` concatène sans fusionner : pour changer une hauteur, un padding ou une taille de texte d'un composant, **ajouter une variante/taille au composant** plutôt que surcharger `h-*`, `px-*` ou `text-*` via `className`.

**Icônes : Lucide uniquement**, trait uniforme, tailles 16 / 18 / 20 / 22.

## 6. Écran d'entraînement

L'écran le plus dépouillé : chronomètre Sora géant (≈ 40 % de la hauteur), nom de l'exercice, round et numéro d'exercice, barre de progression, exercice suivant, trois commandes de 64 px.
Chaque phase a sa couleur **et** sa mise en page (`VISUAL` dans `features/player/PlayerView.tsx`) :

| État | Fond | Couleur | Contenu |
|---|---|---|---|
| Préparation | background | warning | « Premier exercice » + description |
| Effort | background | primary | Nom dominant, « Ensuite : … » |
| Récupération | surface | text-secondary | « Prochain exercice » + description |
| Transition (3 dernières s avant un effort) | primary-dark | primary | « Ça repart » |
| Fin de round | surface | text | « Round N terminé » + progression des rounds |
| Fin de séance | background | primary | Écran dédié : bilan durée / rounds / exercices |

Les chiffres du chronomètre restent toujours en `text` (contraste maximal) ; seul l'anneau prend la couleur de phase.

## 7. Responsive

- **Mobile d'abord** ; testé sur iPhone SE (320×568), grand téléphone (430×932), tablette (820×1180), ordinateur (1440×900).
- Desktop : navigation latérale, mises en page à deux colonnes (Accueil, Générateur + récapitulatif, Préparation réglages + circuit, Séances + historique, Profil), grille 3 colonnes pour la bibliothèque. On ne se contente pas d'agrandir l'écran mobile.
- Lecteur : tailles en `dvh` pour tenir sans défilement sur les petits écrans.

## 8. À ne pas faire

Mélanger les styles ou les familles d'icônes · ajouter des couleurs · mettre des dégradés partout · surcharger les cartes · animer sans raison · réduire la lisibilité du chronomètre · créer un composant qui duplique un existant.
