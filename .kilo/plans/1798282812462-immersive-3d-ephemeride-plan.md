# Plan : Immersion 3D pour l'Éphéméride Historique

## 1. Objectif
Enrichir l'expérience éditoriale et immersive de l'application en introduisant des éléments 3D légers et élégants (sans alourdir l'interface ni nuire à la lisibilité encyclopédique). Deux pistes principales sont envisagées pour l'intégration 3D :
- **Option A (Cartes d'archives en relief 3D)** : Effet de perspective 3D au survol des cartes d'événements et miniatures ("passe-partout" avec profondeur de champ et inclinaison dynamique via CSS 3D / Perspective).
- **Option B (Globe ou Frise Chronologique 3D interactive)** : Intégration d'un composant 3D léger (ex: TresJS / Three.js) pour visualiser le globe terrestre ou une frise orbitale interactive permettant de naviguer dans le temps et l'espace.

---

## 2. Choix Technologiques & Architecture
- **Option privilégiée pour la légèreté et la robustesse** : **CSS 3D Transforms / Perspective** pour les cartes d'événements et le module "À la une", combiné avec **TresJS / Three.js** optionnel pour un globe historique interactif en haut de page si une vraie 3D WebGL est souhaitée.
- **Composants ciblés** :
  - `src/components/FeaturedEvent.vue` : Ajout d'une mise en perspective 3D style "objet d'archive sculpté" (effet tilt au survol).
  - `src/components/EventItem.vue` : Effet de profondeur 3D sur les vignettes d'archives photographiques.
  - `src/components/GlobeView3D.vue` (Optionnel) : Globe 3D interactif pour situer les événements géographiquement si les données Wikipédia fournissent des coordonnées.

---

## 3. Plan d'Implémentation

1. **Phase 1 : Profondeur 3D CSS sur les Cartes (`FeaturedEvent.vue` & `EventItem.vue`)**
   - Mise en place de `perspective: 1000px`, `transform-style: preserve-3d` et effets de rotation/tilt subtils au survol (effet hologramme / archive précieuse).
2. **Phase 2 : Prototype 3D WebGL (TresJS / Three.js)**
   - Installation de `@tresjs/core` et `@tresjs/cientos` si l'on souhaite un globe 3D interactif.
   - Intégration d'un widget de globe terrestre stylisé sépia/vintages dans le header ou en mode immersif.
3. **Phase 3 : Validation et Accessibilité**
   - S'assurer que les animations 3D respectent `prefers-reduced-motion` pour l'accessibilité.
   - Vérifier les performances de rendu sur mobile et desktop.
