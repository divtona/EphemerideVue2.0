# Éphéméride — Voyage dans le temps

Application web immersive qui transforme l'éphéméride quotidien en **couloir temporel 3D** : la caméra avance le long d'une spline et découvre les événements historiques, naissances et décès du jour, classés chronologiquement.

## Fonctionnalités

- **Scène 3D Three.js** : couloir sur spline, cartes-événements holographiques, rivière de particules, traînées de warp, portails d'époque, ambiances colorées par période.
- **Navigation temporelle** : molette, glissement tactile, clavier (`↑`/`↓`, `PageUp`/`PageDown`, `Home`/`End`), rail de progression avec graduations d'époque cliquables.
- **Focus sur une carte** : un clic (ou un tap) fait s'arrêter la caméra devant l'événement ; `Échap`, la croix ou un clic à côté referme le focus.
- **Changement de date** : navigation jour précédent / suivant, sélecteur de date, retour à aujourd'hui, synchronisation `?date=YYYY-MM-DD` dans l'URL (partageable), préchargement silencieux de J‑1 et J+1.
- **Données Wikipédia** : API REST *On This Day* (fr.wikipedia.org), requêtes dédupliquées, timeout 10 s, gestion des échecs partiels et course de requêtes annulée.
- **HUD** : recherche visuelle dans la chronologie, fiche événement, fiche mobile en *bottom sheet* glissable, favoris persistants (localStorage).
- **Horloge céleste SVG** : mécanique animée avec GSAP, anneau et libellé d'époque en français.
- **Accessibilité** : fallback complet sans WebGL, dialogue favoris avec piège de focus, slider ARIA, annonces discrètes, `prefers-reduced-motion` respecté.
- **Mobile & performance** : profil d'affichage adaptatif (`high` / `medium` / `low`), DPR plafonné, qualité dégressive si les FPS chutent, pause du rendu onglet caché ou tiroir ouvert, LUT de spline.

## Stack

- [Vue 3](https://vuejs.org/) (Composition API, `<script setup>`)
- [Vite](https://vite.dev/)
- [Three.js](https://threejs.org/)
- [GSAP](https://gsap.com/)
- [Tailwind CSS 4](https://tailwindcss.com/) (via `@tailwindcss/vite`) + tokens CSS maison
- [Vitest](https://vitest.dev/) et [ESLint](https://eslint.org/)

## Prérequis

- Node.js `^20.19.0` ou `>= 22.12.0`

## Installation & scripts

```sh
npm install

# Développement (http://localhost:5173)
npm run dev

# Build de production
npm run build

# Prévisualisation du build
npm run preview

# Qualité
npm run lint
npm run test
npm run test:watch
```

## Architecture

```text
src/
  App.vue                      # Orchestration : données, catégorie, tiroir favoris, SEO
  components/
    Interactive3DWorld.vue     # Scène Three.js, caméra, focus, overlays, fallback WebGL
    TimelineHud.vue            # HUD : dates, catégories, rail, fiche événement, onboarding
    CelestialClock.vue         # Horloge SVG mécanique (GSAP quickTo)
    BookmarksDrawer.vue        # Tiroir des favoris (Teleport, dialogue accessible)
  composables/
    useEphemeride.js           # État date/données/chargement/erreur, URL, abort, préchargement
    useTimelineScroll.js       # Progression, molette, clavier, bornes
    useBookmarks.js            # Favoris partagés, validation, localStorage
  services/
    wikipedia.js               # API On This Day : cache, dédup, timeout, erreurs agrégées
  config/
    eras.js                    # Source unique des époques (seuils, palettes, libellés FR)
  utils/
    displayProfile.js          # Détection matériel + paliers qualité
    itemId.js                  # Identifiants déterministes
    reducedMotion.js           # Préférence prefers-reduced-motion réactive
    seo.js                     # Titre, meta, canonical, OG/Twitter, JSON-LD
  assets/
    main.css / base.css        # Tailwind + tokens éditoriaux thème sombre
tests/                         # Tests unitaires Vitest
public/                        # Favicon, robots.txt, sitemap.xml, og-image.png
```

## Sources de données

Les événements proviennent de l'endpoint public Wikimedia :

```text
https://fr.wikipedia.org/api/rest_v1/feed/onthisday/{events|births|deaths}/{mm}/{dd}
```

Aucune clé API n'est nécessaire. Les vignettes et liens renvoient vers Wikipédia.

## Accessibilité et respect du mouvement

- `prefers-reduced-motion: reduce` désactive le grain animé, le FOV dynamique, le roulis, la respiration de caméra, la lévitation des cartes, le warp et les transitions de focus.
- Si WebGL est indisponible, une liste chronologique accessible remplace la scène 3D.
- Le tiroir des favoris piège le focus, se ferme avec `Échap` et restaure le focus à l'élément déclencheur.
- Le rail de progression est un slider ARIA pilotable au clavier.

## Licence

Projet personnel — les contenus historiques proviennent de Wikipédia (CC BY-SA).
