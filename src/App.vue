<template>
  <div id="app" class="app-layout">
    <EphemerideHeader
      :iso-date="dateISO"
      :stats="editionStats"
      @change-date="changerDate"
    />

    <QuickNav
      :bookmark-count="bookmarks.length"
      :bookmarks-open="bookmarksOpen"
      @prev="naviguerJours(-1)"
      @next="naviguerJours(1)"
      @today="allerAujourdhui"
      @toggle-bookmarks="bookmarksOpen = !bookmarksOpen"
    />

    <main class="main-content">
      <div class="content-container">
        <SearchFilter
          v-model="searchQuery"
          v-model:category="activeCategory"
        />

        <EraFilter
          v-model="activeEra"
        />

        <Transition name="fade" mode="out-in">
          <ErrorMessage
            v-if="erreur"
            :message="erreur"
            @retry="reessayer"
            key="error"
          />

          <LoadingIndicator v-else-if="chargement" key="loading" />

          <div v-else key="content" class="sections-wrapper">
            <!-- Featured event spotlight ("À la une") when no active search/era restricting it -->
            <FeaturedEvent
              v-if="featuredItem && shouldShowFeatured"
              :item="featuredItem"
              :is-bookmarked="isBookmarked"
              @toggle-bookmark="toggleBookmark"
            />

            <EventSection
              v-if="filteredEvents.length"
              title="Événements"
              type="events"
              :items="filteredEvents"
              :is-bookmarked="isBookmarked"
              @toggle-bookmark="toggleBookmark"
            />
            <EventSection
              v-if="filteredBirths.length"
              title="Naissances"
              type="births"
              :items="filteredBirths"
              :is-bookmarked="isBookmarked"
              @toggle-bookmark="toggleBookmark"
            />
            <EventSection
              v-if="filteredDeaths.length"
              title="Décès"
              type="deaths"
              :items="filteredDeaths"
              :is-bookmarked="isBookmarked"
              @toggle-bookmark="toggleBookmark"
            />

            <EmptyState v-if="estVideOuFiltreVide" />
          </div>
        </Transition>
      </div>
    </main>

    <BookmarksDrawer
      :is-open="bookmarksOpen"
      :bookmarks="bookmarks"
      @close="bookmarksOpen = false"
      @remove="removeBookmark"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useEphemeride } from './composables/useEphemeride.js'
import { useBookmarks } from './composables/useBookmarks.js'

import EphemerideHeader from './components/EphemerideHeader.vue'
import QuickNav from './components/QuickNav.vue'
import SearchFilter from './components/SearchFilter.vue'
import EraFilter from './components/EraFilter.vue'
import FeaturedEvent from './components/FeaturedEvent.vue'
import BookmarksDrawer from './components/BookmarksDrawer.vue'
import EventSection from './components/EventSection.vue'
import ErrorMessage from './components/ErrorMessage.vue'
import LoadingIndicator from './components/LoadingIndicator.vue'
import EmptyState from './components/EmptyState.vue'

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
const searchQuery = ref('')
const activeCategory = ref('all')
const activeEra = ref('all')

const editionStats = computed(() => ({
  events: donnees.value.events?.length || 0,
  births: donnees.value.births?.length || 0,
  deaths: donnees.value.deaths?.length || 0
}))

const matchesEra = (year) => {
  if (activeEra.value === 'all') return true
  const y = Number(year)
  if (isNaN(y)) return true
  switch (activeEra.value) {
    case 'ancient': return y <= 476
    case 'medieval': return y >= 477 && y <= 1492
    case 'modern': return y >= 1493 && y <= 1789
    case '19th': return y >= 1790 && y <= 1899
    case '20th': return y >= 1900 && y <= 1999
    case 'contemporary': return y >= 2000
    default: return true
  }
}

const filterItems = (items) => {
  if (!items) return []
  const q = searchQuery.value.toLowerCase().trim()
  return items.filter(item => {
    if (!matchesEra(item.year)) return false
    if (!q) return true
    return (
      item.text.toLowerCase().includes(q) ||
      String(item.year).includes(q) ||
      item.pages?.some(p => p.title.toLowerCase().includes(q))
    )
  })
}

const filteredEvents = computed(() => {
  if (activeCategory.value !== 'all' && activeCategory.value !== 'events') return []
  return filterItems(donnees.value.events)
})

const filteredBirths = computed(() => {
  if (activeCategory.value !== 'all' && activeCategory.value !== 'births') return []
  return filterItems(donnees.value.births)
})

const filteredDeaths = computed(() => {
  if (activeCategory.value !== 'all' && activeCategory.value !== 'deaths') return []
  return filterItems(donnees.value.deaths)
})

const featuredItem = computed(() => {
  const events = donnees.value.events || []
  if (events.length === 0) return null
  const withThumb = events.find(e => e.pages?.[0]?.thumbnail)
  return withThumb || events[0]
})

const shouldShowFeatured = computed(() => {
  if (!featuredItem.value) return false
  if (activeCategory.value !== 'all' && activeCategory.value !== 'events') return false
  if (!matchesEra(featuredItem.value.year)) return false
  const q = searchQuery.value.toLowerCase().trim()
  if (q) {
    const item = featuredItem.value
    const matchesQ = item.text.toLowerCase().includes(q) ||
      String(item.year).includes(q) ||
      item.pages?.some(p => p.title.toLowerCase().includes(q))
    if (!matchesQ) return false
  }
  return true
})

const estVideOuFiltreVide = computed(() => {
  if (chargement.value || erreur.value) return false
  const hasData = (donnees.value.events?.length || donnees.value.births?.length || donnees.value.deaths?.length)
  if (!hasData) return true
  return filteredEvents.value.length === 0 && filteredBirths.value.length === 0 && filteredDeaths.value.length === 0
})

onMounted(() => {
  allerAujourdhui()
})
</script>

<style>
.app-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-content {
  flex: 1;
  padding: var(--space-8) var(--space-4) var(--space-16);
}

.content-container {
  max-width: var(--content-width);
  margin: 0 auto;
}

.sections-wrapper {
  display: flex;
  flex-direction: column;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--transition-base);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>