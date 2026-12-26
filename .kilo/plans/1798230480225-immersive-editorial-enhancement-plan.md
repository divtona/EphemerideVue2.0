# Plan : Immersion Éditoriale et Amélioration de l'Expérience Historique

## 1. Objectif
Transformer l'interface actuelle en une expérience immersive totale inspirée des grandes gazettes historiques et des portails d'archives de prestige (ex: Gallica, The Times Digital Archive, RetroNews). Accentuer l'authenticité visuelle, la mise en page de presse ancienne et l'engagement interactif.

---

## 2. Pistes d'Amélioration & Fonctionnalités Immersives

### 2.1. Direction Artistique "Gazette & Archives"
- **Texture & Ambiance Papivore** : Subtile teinte parchemin chaud (`#FBF9F5`), encre sépia/charbon foncée, filets typographiques doubles inspirés de la une des journaux du XIXe siècle.
- **En-tête de Manchette (Masthead)** : Ajout d'une ligne de manchette stylisée (ex: *Édition Historique quotidienne*, *Fondé sur les archives universelles*), numéro d'édition fictif basé sur le jour de l'année (ex: *No. 360 — 365e jour de l'an*).
- **Lettrines & Typographie** : Utilisation de lettrines élégantes sur les premiers éléments de chaque section, espacement des caractères (tracking) soigné sur les métadonnées.

### 2.2. Navigation par Ères & Siècles
- **Frise chronologique / Sélecteur d'époques** : Un sélecteur rapide permettant de filtrer ou de sauter directement par siècle (Antiquité, Moyen Âge, Révolution, XIXe siècle, XXe siècle, Époque contemporaine) lorsque de nombreux événements sont présents.
- **Mise en valeur des portraits** : Cadre de type "passe-partout" ou "carte postale ancienne" pour les miniatures Wikipedia (naissances/décès/événements), avec effet de survol sophistiqué.

### 2.3. Fonctionnalités Immersives Avancées
- **Mode "Gazette / Impression"** : Un bouton de mise en page épurée prêt pour l'impression ou la lecture plein écran sans distractions.
- **Citation ou Événement à la une ("À la une")** : Mise en exergue du fait historique le plus marquant du jour en haut de page dans un encadré façon "Grand Titre".
- **Statistiques historiques du jour** : Un mini-résumé en haut (ex: *16 événements, 4 naissances, 2 décès répertoriés en cette date*).

---

## 3. Plan d'Implémentation (Prochaines Étapes)

1. **Phase 1 : Refonte de la Manchette et En-tête (`EphemerideHeader.vue`)**
   - Intégrer les filets de presse, le numéro d'édition et les statistiques du jour.
2. **Phase 2 : Module "À la une" (`FeaturedEvent.vue`)**
   - Extraire et mettre en valeur l'événement phare de la date en haut du flux.
3. **Phase 3 : Filtre par Ère / Siècle (`EraFilter.vue`)**
   - Ajouter un sélecteur d'époque pour classer ou cibler les événements par siècle.
4. **Phase 4 : Polissage Visuel des Médias (`EventItem.vue`)**
   - Appliquer l'habillage graphique "archive photographique" aux miniatures (bordure fine, ombre portée d'archive).
