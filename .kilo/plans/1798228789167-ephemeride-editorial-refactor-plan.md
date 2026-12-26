# Plan: Refonte Éditoriale et Architecturale d'ÉphémérideVue 2.0

## 1. Objectif
Transformer l'application actuelle en une plateforme web éditoriale haut de gamme, inspirée des archives historiques et de la grande presse (ex: Gallica, The New York Times Archives). Éliminer tous les tics visuels génériques/IA (ombres lourdes, bordures gauches colorées, cartes uniformes) au profit d'un design typographique sobre, soigné et rigoureux.

---

## 2. Architecture & Organisation des Fichiers

### 2.1. Services & Composables
- **`src/services/wikipedia.js`** : Centralisation des appels API Wikimedia REST (`/feed/onthisday/...`), gestion des erreurs réseau, mise en cache mémoire des résultats par date pour éviter les requêtes redondantes.
- **`src/composables/useEphemeride.js`** : Encapsulation de l'état (date courante, données, chargement, erreurs, AbortController) et des actions associées (changement de date, retry).
- **`src/composables/useBookmarks.js`** : Gestion des favoris historiques stockés dans le `localStorage` avec persistance et réactivité.

### 2.2. Composants UI (Refonte complète)
- **`src/components/EphemerideHeader.vue`** : En-tête typographique raffiné (Playfair Display), affichage de la date en français, sélecteur de date intégré et boutons de navigation rapide (Hier, Aujourd'hui, Demain).
- **`src/components/QuickNav.vue`** : Barre de navigation rapide et raccourcis clavier (flèches gauche/droite).
- **`src/components/SearchFilter.vue`** : Recherche instantanée et filtrage par catégorie (Événements, Naissances, Décès).
- **`src/components/EventSection.vue`** : Section éditoriale avec séparateurs d'encre et comptage discret.
- **`src/components/EventItem.vue`** : Ligne chronologique éditoriale (remplacement des cartes SaaS par un agencement typographique épuré avec année en exergue, texte littéraire et lien Wikipédia discret).
- **`src/components/BookmarksDrawer.vue`** : Tiroir latéral ou modal pour consulter les événements favoris sauvegardés.
- **`src/components/LoadingIndicator.vue`** & **`EmptyState.vue`** & **`ErrorMessage.vue`** : États transitoires harmonisés avec le ton éditorial.

---

## 3. Direction Artistique & Tokens CSS (`src/assets/base.css`)

- **Palette de couleurs** :
  - Fond papier d'archive : `#F9F8F6` (mode clair) / `#0A0E14` (mode sombre).
  - Encre principale : `#111418` / `#EEF1F5`.
  - Accents discrets : Cuivre vieilli (`#9B7A31`), Vert forêt (`#234E38`), Sépia (`#6E3A3A`).
- **Typographie** :
  - Titres : `'Playfair Display', Georgia, serif`.
  - Corps : `'Crimson Pro', Georgia, serif`.
  - UI / Métadonnées : `'Inter', sans-serif`.
- **Règles d'ergonomie** :
  - Suppression totale des bordures latérales épaisses (`border-left: 3px`) et des ombres portées excessives.
  - Utilisation de séparateurs fins (`1px solid var(--color-border)`) et de respirations génésiques (espacements).

---

## 4. Étapes d'Implémentation

1. **Phase 1 : Socle et Services**
   - Créer `src/services/wikipedia.js` et le composable `useEphemeride.js`.
   - Mettre à jour `src/assets/base.css` avec les nouveaux tokens de design éditorial.
2. **Phase 2 : Composants de Navigation et Filtres**
   - Implémenter `QuickNav.vue`, `SearchFilter.vue` et `BookmarksDrawer.vue`.
3. **Phase 3 : Refonte des Composants d'Affichage**
   - Refondre `EphemerideHeader.vue`, `EventSection.vue` et `EventItem.vue` (style ligne chronologique épurée).
4. **Phase 4 : Assemblage et Validation**
   - Mettre à jour `App.vue` pour intégrer l'ensemble des modules.
   - Vérifier la robustesse (gestion des dates invalides, annulations réseau, accessibilité clavier).

---

## 5. Plan de Validation
- Lancer `npm run dev` pour tester interactivement le rendu visuel et la navigation entre les dates.
- Vérifier la fluidité des transitions et l'absence de rechargements inutiles grâce au cache.
- S'assurer de la conformité esthétique (zéro effet visuel "IA générique", typographie soignée, lisibilité optimale).
