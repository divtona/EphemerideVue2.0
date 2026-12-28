<template>
  <div id="app" class="app-layout">
    <Interactive3DWorld
      :events="filteredAllEvents"
      :is-bookmarked="isBookmarked"
      :iso-date="dateISO"
      :active-category="activeCategory"
      :bookmark-count="bookmarks.length"
      :loading="chargement"
      :error="erreur"
      @toggle-bookmark="toggleBookmark"
      @prev-day="naviguerJours(-1)"
      @next-day="naviguerJours(1)"
      @today="allerAujourdhui"
      @change-date="changerDate"
      @update:category="activeCategory = $event"
      @toggle-bookmarks="bookmarksOpen = !bookmarksOpen"
      @retry="reessayer"
    />

    <BookmarksDrawer
      :is-open="bookmarksOpen"
      :bookmarks="bookmarks"
      @close="bookmarksOpen = false"
      @remove="removeBookmark"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useEphemeride } from './composables/useEphemeride.js'
import { useBookmarks } from './composables/useBookmarks.js'
import { updateMetaTags } from './utils/seo.js'

import BookmarksDrawer from './components/BookmarksDrawer.vue'
import Interactive3DWorld from './components/Interactive3DWorld.vue'

const {
  dateISO,
  donnees,
  chargement,
  erreur,
  changerDate,
  naviguerJours,
  allerAujourdhui,
  reessayer
} = useEphemeride()

const {
  bookmarks,
  isBookmarked,
  toggleBookmark,
  removeBookmark
} = useBookmarks()

const bookmarksOpen = ref(false)
const activeCategory = ref('all')

const filteredAllEvents = computed(() => {
  const events = activeCategory.value === 'all' || activeCategory.value === 'events'
    ? (donnees.value.events || []).map(item => ({ ...item, type: item.type || 'events' }))
    : []
  const births = activeCategory.value === 'all' || activeCategory.value === 'births'
    ? (donnees.value.births || []).map(item => ({ ...item, type: item.type || 'births' }))
    : []
  const deaths = activeCategory.value === 'all' || activeCategory.value === 'deaths'
    ? (donnees.value.deaths || []).map(item => ({ ...item, type: item.type || 'deaths' }))
    : []

  return [...events, ...births, ...deaths]
})

// Les métadonnées ne reflètent les compteurs que lorsque les données de la date
// courante sont réellement chargées (jamais les anciens compteurs pendant un
// chargement ou après un échec).
watch([dateISO, donnees, chargement, erreur], () => {
  const evs = donnees.value.events || []
  const births = donnees.value.births || []
  const deaths = donnees.value.deaths || []
  const loaded = Boolean(dateISO.value) && !chargement.value && !erreur.value
  updateMetaTags({
    dateISO: dateISO.value,
    eventsCount: evs.length,
    birthsCount: births.length,
    deathsCount: deaths.length,
    sampleEvents: loaded ? [...evs, ...births, ...deaths] : [],
    loaded
  })
}, { immediate: true })

onMounted(() => {
  allerAujourdhui()
})
</script>

<style>
.app-layout {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #020408;
}
</style>
