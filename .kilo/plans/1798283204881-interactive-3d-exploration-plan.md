# Plan : Refonte Experte 3D & Respect des Bonnes Pratiques Three.js (Chronosphère Historique)

## 1. Objectif
Corriger le désordre visuel et appliquer les bonnes pratiques professionnelles de Three.js (gestion mémoire, disposal, optimisation des performances, raycasting fluide, disposition en couloir chronologique élégant) pour offrir une expérience 3D fluide, lisible et immersive inspirée de [landing.love](https://www.landing.love/).

## 2. Bonnes Pratiques Three.js & Architecture WebGL
- **Gestion des Ressources & Mémoire (Disposal)** : 
  - Libération systématique des géométries (`geometry.dispose()`), matériaux (`material.dispose()`) et textures canvas (`texture.dispose()`) lors du nettoyage du composant ou de la mise à jour des données pour éviter les fuites mémoire (WebGL context loss).
- **Disposition Spatiale & Lisibilité** :
  - Remplacement de la dispersion aléatoire par un **couloir chronologique sinueux / ruban temporel ordonné** (tri strict par année croissante).
  - Espacement rigoureux et limitation des éléments affichés (fenêtrage / LOD visuel) pour garantir un rendu net sans surcharge visuelle.
- **Interactivité & Raycasting Optimisé** :
  - Changement dynamique du curseur de la souris (`cursor: pointer`) au survol des cartes 3D interactives.
  - Inertie et amortissement fluide (`lerp`) pour les déplacements de caméra au scroll et au glissement tactile.
- **Accessibilité & Confort** :
  - Respect de `prefers-reduced-motion` pour désactiver les animations flottantes en arrière-plan.
  - Navigation au clavier (touches Flèche Haut / Bas) en complément du scroll et du drag.

## 3. Plan d'Implémentation (`Interactive3DWorld.vue`)

1. **Phase 1 : Optimisation Mémoire & Disposal**
   - Implémentation rigoureuse du cycle de vie WebGL (nettoyage et `dispose()` de chaque objet, texture, géométrie et matériau).
2. **Phase 2 : Couloir Temporel Chronologique & Visuel Épuré**
   - Structuration en frise sinueuse ordonnée par année.
   - Éclairage atmosphérique précis et brouillard exponentiel (`THREE.FogExp2`) pour estomper élégamment les cartes lointaines.
3. **Phase 3 : Ergonomie & Raycasting Avancé**
   - Détection de survol pour effet de zoom subtil et curseur pointeur.
   - Navigation fluide par molette (2 doigts) et glissement tactile avec inertie (`lerp`).
4. **Phase 4 : Validation & Tests**
   - Build de production (`npm run build`) et vérification de l'absence de fuite mémoire ou de ralentissement.

## 4. Validation
- Vérification du build (`npm run build`).
- Fluidité à 60 FPS sur desktop et mobile.
