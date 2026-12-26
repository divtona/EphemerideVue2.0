# Plan : Exploration 3D Interactive (Inspiré de landing.love)

## 1. Objectif
Transformer l'expérience de l'Éphéméride en une aventure immersive en 3D interactive (inspirée de l'esthétique et de l'interactivité de [landing.love](https://www.landing.love/)), permettant à l'utilisateur de se promener, naviguer et explorer les événements historiques dans un espace 3D fluides (globe historique ou galaxie temporelle interactive).

## 2. Choix Technologiques & Architecture
- **Moteur 3D** : Three.js ou TresJS (`@tresjs/core` et `@tresjs/cientos`) pour intégrer un canvas WebGL performant et réactif dans Vue 3.
- **Contrôles de Navigation** : OrbitControls / FlyControls / PointerLockControls pour permettre à l'utilisateur de "se promener" ou de naviguer librement dans l'espace 3D des époques.
- **Composant dédié** : `src/components/Interactive3DWorld.vue` ou `src/components/HistoricalChronosphere.vue`.
- **Intégration UI** : Basculement entre la vue liste classique (gazette) et la vue immersive 3D, avec synchronisation des dates et des événements sélectionnés.

## 3. Plan d'Implémentation

1. **Phase 1 : Dépendances et Scafollding 3D**
   - Installation de `three` et `@types/three` (ou `@tresjs/core`, `@tresjs/cientos`).
   - Création du composant conteneur `Interactive3DWorld.vue`.
2. **Phase 2 : Scène 3D & Navigation (Style landing.love)**
   - Éclairage atmosphérique, particules d'ambiance (poussière d'étoiles / sables du temps).
   - Placement d'objets 3D interactifs (monolithes temporels ou planètes/sphères d'événements) représentant les faits marquants de l'éphéméride.
   - Caméra interactive avec contrôles fluides (orbite, zoom, déplacement / "fly through").
3. **Phase 3 : Synchronisation Données / Interactivité**
   - Connexion des données Wikipédia (titres, années, miniatures, images) aux textures ou étiquettes 3D interactives.
   - Clic sur un objet 3D pour ouvrir le détail de l'événement ou basculer la caméra vers lui.
4. **Phase 4 : Accessibilité & Fallback**
   - Mode de secours 2D pour les appareils sans support WebGL ou avec `prefers-reduced-motion`.
   - Commandes tactiles et clavier (WASD / flèches ou glissement tactile).

## 4. Validation
- Vérification du build (`npm run build`).
- Test de fluidité (60 FPS) et de responsivité sur mobile et desktop.
