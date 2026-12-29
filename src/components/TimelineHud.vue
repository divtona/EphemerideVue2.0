<template>
  <div class="timeline-hud" :class="{ 'has-focus': Boolean(selectedNode) }">
    <!-- Top Bar: Brand, Date Navigation, Category Filters & Bookmarks -->
    <header class="hud-top-bar">
      <div class="hud-brand-group">
        <div class="hud-brand">
          <span class="hud-dot" aria-hidden="true"></span>
          <span class="hud-title">Éphéméride</span>
          <span class="hud-date-sep" aria-hidden="true">·</span>
          <span class="hud-date-label">{{ formattedDate }}</span>
          <span
            v-if="currentEra"
            class="hud-era-chip"
            :style="{ color: currentEra.color, borderColor: `${currentEra.color}66`, background: `${currentEra.color}1a` }"
          >
            {{ currentEra.label }}
          </span>
        </div>

        <div class="hud-date-nav" role="group" aria-label="Navigation par date">
          <button type="button" class="hud-icon-btn" @click="$emit('prev-day')" aria-label="Jour précédent" title="Jour précédent">
            ‹
          </button>
          <button type="button" class="hud-pill-btn" @click="$emit('today')" title="Aujourd'hui">
            Aujourd'hui
          </button>
          <button type="button" class="hud-icon-btn" @click="$emit('next-day')" aria-label="Jour suivant" title="Jour suivant">
            ›
          </button>
          <button type="button" class="hud-icon-btn" @click="openPicker" aria-label="Choisir une date" title="Choisir une date">
            <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
          </button>
          <input
            ref="pickerRef"
            type="date"
            :value="isoDate"
            :max="todayISO"
            @change="onDateChange"
            class="hidden-picker"
            aria-label="Sélectionner une date"
            tabindex="-1"
          />
        </div>
      </div>

      <!-- Category Filters -->
      <div class="hud-categories" role="tablist" aria-label="Filtrer par catégorie">
        <button
          v-for="cat in categories"
          :key="cat.value"
          type="button"
          role="tab"
          :aria-selected="activeCategory === cat.value"
          class="hud-cat-btn"
          :class="{ active: activeCategory === cat.value }"
          @click="$emit('update:category', cat.value)"
        >
          {{ cat.label }}
        </button>
      </div>

      <!-- Right Actions: Bookmarks -->
      <div class="hud-quick-actions">
        <button type="button" class="hud-pill-btn hud-icon-square hud-jump-btn" @click="$emit('scroll-top')" aria-label="Revenir au début de la chronologie" title="Début">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="19 20 9 12 19 4 19 20"></polygon>
            <line x1="5" y1="4" x2="5" y2="20"></line>
          </svg>
        </button>
        <button type="button" class="hud-pill-btn hud-icon-square hud-jump-btn" @click="$emit('scroll-bottom')" aria-label="Aller à la fin de la chronologie" title="Fin">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="5 4 15 12 5 20 5 4"></polygon>
            <line x1="19" y1="4" x2="19" y2="20"></line>
          </svg>
        </button>
        <button
          type="button"
          class="hud-bookmark-btn"
          :aria-label="`Ouvrir les favoris (${bookmarks.length})`"
          @click="$emit('toggle-bookmarks')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 inline-block" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          <span class="hud-bookmark-label">Favoris</span>
          <span v-if="bookmarks.length > 0" class="hud-badge">{{ bookmarks.length }}</span>
        </button>
      </div>

      <!-- Compteur compact, visible uniquement sur mobile -->
      <span class="hud-mobile-counter" aria-hidden="true">{{ currentIndexLabel }}</span>
    </header>

    <!-- Loading / Error Banner -->
    <div v-if="loading || error" class="hud-status-overlay">
      <div v-if="loading" class="hud-status-pill" role="status" aria-live="polite">
        <span class="hud-spinner" aria-hidden="true"></span>
        Chargement des archives…
      </div>
      <div v-else-if="error" class="hud-status-pill hud-status-error" role="alert">
        <span>{{ error }}</span>
        <button type="button" class="hud-retry-btn" @click="$emit('retry')">Réessayer</button>
      </div>
    </div>

    <!-- Right Scrubber / Progress Bar -->
    <div class="hud-progress-sidebar">
      <div class="progress-track-wrap">
        <div
          ref="trackRef"
          class="progress-track"
          role="slider"
          tabindex="0"
          aria-orientation="vertical"
          aria-label="Progression dans la chronologie"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(progressPercent * 100)"
          :aria-valuetext="progressValueText"
          @click="onTrackClick"
          @keydown="onSliderKeydown"
        >
          <div class="progress-fill" :style="{ height: `${progressPercent * 100}%` }"></div>
          <button
            v-for="marker in eraMarkers"
            :key="marker.id"
            type="button"
            class="era-marker"
            :class="{ active: currentEra?.id === marker.id }"
            :style="{ bottom: `${marker.ratio * 100}%`, '--marker-color': marker.color }"
            :title="`Aller à l'époque : ${marker.label}`"
            :aria-label="`Aller à l'époque : ${marker.label}`"
            @click.stop="$emit('set-progress', marker.ratio)"
          ></button>
          <div class="progress-thumb" :style="{ bottom: `${progressPercent * 100}%` }">
            <span class="thumb-tooltip">{{ currentYearLabel || '—' }}</span>
          </div>
        </div>
      </div>
      <div class="progress-labels">
        <span class="bound-label">Fin</span>
        <span class="current-counter">{{ currentIndexLabel }}</span>
        <span class="bound-label">Début</span>
      </div>
    </div>

    <!-- Bottom Area: Scrollytelling Active Event Card + Auto-hiding Hint -->
    <div class="hud-bottom-area">
      <transition name="hud-slide" mode="out-in">
        <article
          v-if="displayNode"
          :key="displayNode.year + (displayNode.pages?.[0]?.title || '') + displayNode.type"
          class="node-editorial-card"
          :class="{ 'is-collapsed': !sheetExpanded, 'is-dragging': sheetDragging }"
          aria-label="Fiche de l'événement"
        >
          <div
            class="sheet-handle"
            aria-hidden="true"
            @pointerdown="onHandlePointerDown"
            @pointermove="onHandlePointerMove"
            @pointerup="onHandlePointerUp"
            @pointercancel="onHandlePointerUp"
          >
            <span></span>
          </div>
          <div class="card-top-row">
            <div class="card-year-badge">{{ displayNode.year }}</div>
            <span class="card-type-tag" :class="`type-${displayNode.type}`">{{ formatType(displayNode.type) }}</span>
            <button
              v-if="selectedNode"
              type="button"
              class="card-close-x"
              @click="$emit('unselect')"
              aria-label="Fermer la fiche"
              title="Fermer"
            >
              ×
            </button>
          </div>

          <div class="card-body-grid">
            <div v-if="displayNode.pages?.[0]?.thumbnail" class="card-thumb-box">
              <img :src="displayNode.pages[0].thumbnail" :alt="displayNode.pages[0].title" loading="lazy" />
            </div>
            <div class="card-content-box">
              <h3 class="card-item-title">{{ displayNode.pages?.[0]?.title || 'Événement historique' }}</h3>
              <p class="card-item-text">{{ displayNode.text }}</p>
            </div>
          </div>

          <div class="card-footer-row">
            <a
              v-if="displayNode.pages?.[0]?.wiki_url"
              :href="displayNode.pages[0].wiki_url"
              target="_blank"
              rel="noopener noreferrer"
              class="wiki-external-link"
            >
              Consulter sur Wikipédia ↗
            </a>
            <button
              type="button"
              class="bookmark-action-btn"
              :class="{ bookmarked: isCurrentBookmarked }"
              :aria-pressed="isCurrentBookmarked"
              @click="onToggleBookmark"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 inline-block mr-1" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
              {{ isCurrentBookmarked ? 'Dans vos favoris' : 'Ajouter aux favoris' }}
            </button>
          </div>
        </article>
      </transition>

      <transition name="fade-hint">
        <div v-if="showOnboarding" class="hud-onboarding" role="note">
          <div class="onboarding-line onboarding-desktop">
            <span aria-hidden="true">🖱️</span> Molette, glissement ou <kbd>↑</kbd> <kbd>↓</kbd> pour voyager dans le temps
          </div>
          <div class="onboarding-line onboarding-subtle onboarding-desktop">
            Cliquez sur une carte pour l'explorer · <kbd>Échap</kbd> pour revenir
          </div>
          <div class="onboarding-line onboarding-mobile">
            <span aria-hidden="true">👆</span> Glissez pour voyager · touchez une carte pour l'explorer
          </div>
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { getEraForYear } from '../config/eras.js'
import { useBookmarks } from '../composables/useBookmarks.js'

const props = defineProps({
  progress: { type: Number, default: 0 },
  totalCount: { type: Number, default: 0 },
  currentIndex: { type: Number, default: 0 },
  currentYearLabel: { type: String, default: '' },
  selectedNode: { type: Object, default: null },
  activeEvent: { type: Object, default: null },
  isoDate: { type: String, default: '' },
  activeCategory: { type: String, default: 'all' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null },
  hasScrolled: { type: Boolean, default: false },
  eraMarkers: { type: Array, default: () => [] }
})

const emit = defineEmits([
  'scroll-top',
  'scroll-bottom',
  'set-progress',
  'unselect',
  'prev-day',
  'next-day',
  'today',
  'change-date',
  'update:category',
  'toggle-bookmarks',
  'retry'
])

const { bookmarks, isBookmarked, toggleBookmark } = useBookmarks()

const categories = [
  { value: 'all', label: 'Tout' },
  { value: 'events', label: 'Événements' },
  { value: 'births', label: 'Naissances' },
  { value: 'deaths', label: 'Décès' }
]

const trackRef = ref(null)
const pickerRef = ref(null)

// Mobile : fiche en bottom sheet repliable par glissement.
const sheetExpanded = ref(true)
const sheetDragging = ref(false)
let handleStartY = 0
let handleDelta = 0

const onHandlePointerDown = (e) => {
  if (e.button !== undefined && e.button !== 0) return
  handleStartY = e.clientY
  handleDelta = 0
  sheetDragging.value = true
  e.currentTarget.setPointerCapture?.(e.pointerId)
}

const onHandlePointerMove = (e) => {
  if (!sheetDragging.value) return
  handleDelta = Math.max(0, e.clientY - handleStartY)
}

const onHandlePointerUp = (e) => {
  if (!sheetDragging.value) return
  sheetDragging.value = false
  e.currentTarget.releasePointerCapture?.(e.pointerId)
  if (handleDelta > 64) sheetExpanded.value = false
  else if (handleDelta < 10 && !sheetExpanded.value) sheetExpanded.value = true
  handleDelta = 0
}

watch(() => props.selectedNode, () => {
  sheetExpanded.value = true
})

const displayNode = computed(() => {
  if (props.loading) return null
  return props.selectedNode || props.activeEvent
})

const currentEra = computed(() => {
  const y = parseInt(props.currentYearLabel, 10)
  return Number.isFinite(y) ? getEraForYear(y) : null
})

const isCurrentBookmarked = computed(() => {
  const node = displayNode.value
  return Boolean(node) && isBookmarked(node)
})

const onToggleBookmark = () => {
  if (displayNode.value) toggleBookmark(displayNode.value)
}

const progressPercent = computed(() => Math.max(0, Math.min(1, Number(props.progress) || 0)))

const currentIndexLabel = computed(() => {
  if (props.totalCount <= 0) return '0 / 0'
  const idx = Math.max(0, Math.min(props.totalCount - 1, props.currentIndex))
  return `${idx + 1} / ${props.totalCount}`
})

const progressValueText = computed(() => {
  const pct = Math.round(progressPercent.value * 100)
  return props.currentYearLabel ? `${props.currentYearLabel} — ${pct} %` : `${pct} %`
})

const showOnboarding = computed(() => (
  !props.hasScrolled && !props.loading && !props.error && props.totalCount > 0
))

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
]

const formattedDate = computed(() => {
  if (!props.isoDate) return ''
  const [, mm, dd] = props.isoDate.split('-').map(Number)
  return `${dd} ${MOIS[mm - 1] || ''}`
})

const todayISO = computed(() => {
  const t = new Date()
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
})

const openPicker = () => {
  if (!pickerRef.value) return
  if (typeof pickerRef.value.showPicker === 'function') {
    pickerRef.value.showPicker()
  } else {
    pickerRef.value.click()
  }
}

const onDateChange = (e) => {
  if (e.target.value) emit('change-date', e.target.value)
}

const emitProgress = (ratio) => {
  emit('set-progress', Math.max(0, Math.min(1, ratio)))
}

const onTrackClick = (e) => {
  if (!trackRef.value) return
  const rect = trackRef.value.getBoundingClientRect()
  const clickY = e.clientY - rect.top
  const ratio = 1 - Math.max(0, Math.min(1, clickY / rect.height))
  emitProgress(ratio)
}

const onSliderKeydown = (e) => {
  let delta = null
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = 0.03
  else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -0.03
  else if (e.key === 'PageUp') delta = 0.15
  else if (e.key === 'PageDown') delta = -0.15
  else if (e.key === 'Home') delta = -1
  else if (e.key === 'End') delta = 1
  if (delta === null) return
  e.preventDefault()
  if (delta === -1) emitProgress(0)
  else if (delta === 1) emitProgress(1)
  else emitProgress(progressPercent.value + delta)
}

const formatType = (type) => {
  switch (type) {
    case 'events': return 'Événement'
    case 'births': return 'Naissance'
    case 'deaths': return 'Décès'
    default: return 'Jalon'
  }
}
</script>

<style scoped>
.timeline-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px 24px;
  padding-top: max(20px, env(safe-area-inset-top));
  padding-bottom: max(20px, env(safe-area-inset-bottom));
  font-family: var(--font-ui);
  z-index: 10;
}

.hud-top-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  pointer-events: auto;
}

.hud-brand-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hud-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(10, 14, 21, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 8px 16px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(14px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.hud-dot {
  width: 8px;
  height: 8px;
  background: #f7d358;
  border-radius: 50%;
  box-shadow: 0 0 10px #f7d358;
  flex-shrink: 0;
}

.hud-title {
  color: #fff;
  font-weight: 700;
  font-size: 14px;
  letter-spacing: 0.03em;
}

.hud-date-sep {
  color: rgba(255, 255, 255, 0.35);
}

.hud-date-label {
  color: #f7d358;
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
}

.hud-era-chip {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
  white-space: nowrap;
}

.hud-date-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(10, 14, 21, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 4px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(10px);
  position: relative;
}

.hud-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: #fff;
  font-size: 18px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s ease;
}

.hud-icon-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.hidden-picker {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.hud-categories {
  display: inline-flex;
  gap: 4px;
  background: rgba(10, 14, 21, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 4px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(10px);
}

.hud-cat-btn {
  padding: 7px 14px;
  border-radius: var(--radius-full);
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  font-weight: 600;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.hud-cat-btn:hover {
  color: #fff;
}

.hud-cat-btn.active {
  background: rgba(247, 211, 88, 0.2);
  color: #f7d358;
  border: 1px solid rgba(247, 211, 88, 0.4);
}

.hud-quick-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.hud-pill-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #fff;
  padding: 7px 14px;
  border-radius: var(--radius-full);
  font-weight: 600;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
  backdrop-filter: blur(8px);
}

.hud-pill-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}

.hud-icon-square {
  min-width: 34px;
  min-height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
}

.hud-bookmark-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(10, 14, 21, 0.85);
  border: 1px solid rgba(247, 211, 88, 0.35);
  color: #f7d358;
  padding: 8px 14px;
  border-radius: var(--radius-full);
  font-weight: 600;
  font-size: 12px;
  backdrop-filter: blur(10px);
  transition: all 0.15s ease;
}

.hud-bookmark-btn:hover {
  background: rgba(247, 211, 88, 0.15);
}

.hud-badge {
  background: #f7d358;
  color: #111;
  font-size: 11px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}

/* Compteur réservé au format mobile */
.hud-mobile-counter {
  display: none;
}

.hud-status-overlay {
  position: absolute;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: auto;
  z-index: 12;
}

.hud-status-pill {
  background: rgba(10, 14, 21, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 9px 18px;
  border-radius: var(--radius-full);
  font-size: 13px;
  backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
  max-width: 100%;
}

.hud-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(247, 211, 88, 0.25);
  border-top-color: #f7d358;
  animation: hud-spin 0.8s linear infinite;
}

@keyframes hud-spin {
  to { transform: rotate(360deg); }
}

.hud-status-error {
  border-color: rgba(255, 90, 90, 0.5);
  color: #ffb4b4;
  white-space: normal;
  text-align: left;
}

.hud-retry-btn {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  flex-shrink: 0;
}

/* Right Scrubber */
.hud-progress-sidebar {
  position: absolute;
  right: 24px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: auto;
  gap: 10px;
}

.progress-track-wrap {
  padding: 10px 12px;
  margin: -10px -12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.progress-track {
  width: 6px;
  height: 240px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: var(--radius-full);
  position: relative;
  cursor: pointer;
  touch-action: none;
}

.progress-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(180deg, #fff3c4, #f7d358);
  border-radius: var(--radius-full);
  box-shadow: 0 0 10px rgba(247, 211, 88, 0.55);
}

.era-marker {
  position: absolute;
  left: 50%;
  width: 10px;
  height: 10px;
  transform: translate(-50%, 50%) rotate(45deg);
  background: #0b0e14;
  border: 1.5px solid var(--marker-color, #fff);
  border-radius: 2px;
  padding: 0;
  transition: transform 0.15s ease, background 0.15s ease;
  z-index: 2;
}

/* Zone tactile élargie autour des graduations d'époque */
.era-marker::before {
  content: '';
  position: absolute;
  inset: -9px;
}

.era-marker:hover,
.era-marker:focus-visible {
  transform: translate(-50%, 50%) rotate(45deg) scale(1.35);
  background: var(--marker-color, #fff);
}

.era-marker.active {
  background: var(--marker-color, #fff);
  box-shadow: 0 0 10px var(--marker-color, #fff);
}

.progress-thumb {
  position: absolute;
  left: 50%;
  transform: translate(-50%, 50%);
  width: 16px;
  height: 16px;
  background: #fff;
  border: 3px solid #f7d358;
  border-radius: 50%;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
  transition: transform 0.15s ease;
  z-index: 3;
}

.progress-thumb:hover {
  transform: translate(-50%, 50%) scale(1.2);
}

.thumb-tooltip {
  position: absolute;
  right: 26px;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(10, 14, 21, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #f7d358;
  padding: 3px 9px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
}

.progress-labels {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.bound-label {
  font-size: 10px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.5);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.current-counter {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: rgba(20, 24, 31, 0.85);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  white-space: nowrap;
}

/* Bottom Area: Active Scrollytelling Card */
.hud-bottom-area {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
  gap: 12px;
  margin-right: 48px;
}

.node-editorial-card {
  pointer-events: auto;
  background: linear-gradient(160deg, rgba(18, 23, 33, 0.94), rgba(10, 13, 20, 0.92));
  border: 1px solid rgba(247, 211, 88, 0.28);
  border-radius: 14px;
  padding: 18px 20px;
  max-width: 500px;
  width: 100%;
  color: #f4f5f7;
  backdrop-filter: blur(18px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
}

.sheet-handle {
  display: none;
}

.card-top-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 10px;
}

.card-year-badge {
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 800;
  color: #f7d358;
}

.card-type-tag {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.8);
  padding: 3px 9px;
  border-radius: 999px;
}

.card-type-tag.type-events { color: #7eb3ff; background: rgba(126, 179, 255, 0.12); }
.card-type-tag.type-births { color: #34d399; background: rgba(52, 211, 153, 0.12); }
.card-type-tag.type-deaths { color: #f87171; background: rgba(248, 113, 113, 0.12); }

.card-close-x {
  margin-left: auto;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  line-height: 1;
  color: rgba(255, 255, 255, 0.65);
  border-radius: 50%;
  transition: background 0.15s ease, color 0.15s ease;
}

.card-close-x:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}

.card-body-grid {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-bottom: 14px;
}

.card-thumb-box {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.2);
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.04);
}

.card-thumb-box img {
  width: 86px;
  height: 108px;
  object-fit: cover;
  display: block;
}

.card-content-box {
  flex: 1;
  min-width: 0;
}

.card-item-title {
  font-family: var(--font-display);
  font-size: 1.1rem;
  font-weight: 700;
  color: #fff;
  margin-bottom: 4px;
  line-height: 1.3;
}

.card-item-text {
  font-family: var(--font-body);
  font-size: 14px;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.82);
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border-top: 1px dashed rgba(255, 255, 255, 0.12);
  padding-top: 10px;
}

.wiki-external-link {
  font-size: 12px;
  font-weight: 600;
  color: #7eb3ff;
}

.wiki-external-link:hover {
  text-decoration: underline;
}

.bookmark-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.bookmark-action-btn svg {
  flex-shrink: 0;
}

.bookmark-action-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.bookmark-action-btn.bookmarked {
  background: #f7d358;
  border-color: #f7d358;
  color: #111;
}

.hud-onboarding {
  position: absolute;
  /* Centré dans l'espace laissé libre à gauche de la fiche événement (500 px + marge) */
  left: calc((100% - 572px) / 2);
  bottom: 28px;
  transform: translateX(-50%);
  background: rgba(10, 14, 21, 0.86);
  border: 1px solid rgba(247, 211, 88, 0.25);
  padding: 10px 18px;
  border-radius: 14px;
  color: rgba(255, 255, 255, 0.85);
  font-size: 12px;
  backdrop-filter: blur(10px);
  text-align: center;
  pointer-events: none;
  width: max-content;
  max-width: calc(100% - 600px);
  z-index: 6;
}

.onboarding-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex-wrap: wrap;
}

.onboarding-line.onboarding-mobile {
  display: none;
}

.onboarding-subtle {
  margin-top: 3px;
  color: rgba(255, 255, 255, 0.55);
  font-size: 11px;
}

.hud-onboarding kbd {
  display: inline-block;
  min-width: 18px;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.08);
  font-family: var(--font-ui);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
}

.hud-slide-enter-active,
.hud-slide-leave-active {
  transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.hud-slide-enter-from,
.hud-slide-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

.fade-hint-leave-active {
  transition: opacity 0.4s ease;
}
.fade-hint-leave-to {
  opacity: 0;
}

@media (max-width: 768px) {
  .timeline-hud {
    padding: 8px 10px;
    padding-top: max(8px, env(safe-area-inset-top));
    padding-bottom: max(8px, env(safe-area-inset-bottom));
  }

  /* En-tête compact sur 3 rangées : marque + favoris / date + compteur / catégories */
  .hud-top-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
  }
  .hud-brand-group {
    display: contents;
  }
  .hud-brand {
    order: 1;
    flex: 1 1 auto;
    min-width: 0;
    padding: 7px 12px;
    gap: 6px;
    white-space: nowrap;
  }
  .hud-title {
    font-size: 13px;
  }
  .hud-date-label {
    font-size: 12px;
  }
  .hud-era-chip {
    display: none;
  }
  .hud-date-nav {
    order: 3;
    padding: 3px;
    gap: 2px;
    flex: 0 0 auto;
  }
  .hud-icon-btn {
    width: 44px;
    height: 44px;
  }
  .hud-date-nav .hud-pill-btn {
    padding: 6px 11px;
    min-height: 44px;
    font-size: 11.5px;
    line-height: 1.1;
  }
  .hud-quick-actions {
    order: 2;
    width: auto;
    margin-left: auto;
    gap: 6px;
  }
  .hud-jump-btn {
    display: none;
  }
  .hud-bookmark-btn {
    min-height: 44px;
    padding: 7px 11px;
    gap: 4px;
  }
  .hud-bookmark-label {
    display: none;
  }
  .hud-bookmark-btn svg {
    width: 17px;
    height: 17px;
  }
  .hud-badge {
    font-size: 10px;
    padding: 1px 5px;
  }
  .hud-mobile-counter {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    order: 4;
    margin-left: auto;
    min-height: 40px;
    padding: 4px 12px;
    border-radius: var(--radius-full);
    background: rgba(10, 14, 21, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: rgba(255, 255, 255, 0.86);
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.02em;
    backdrop-filter: blur(10px);
    white-space: nowrap;
  }
  .hud-categories {
    order: 5;
    flex: 1 1 100%;
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2px;
    padding: 3px;
    border-radius: 14px;
  }
  .hud-cat-btn {
    min-height: 44px;
    padding: 5px 2px;
    font-size: 11.5px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid transparent;
  }
  .hud-cat-btn.active {
    border-color: rgba(247, 211, 88, 0.4);
  }

  .hud-status-overlay {
    top: 176px;
    width: calc(100% - 20px);
    display: flex;
    justify-content: center;
  }
  .hud-progress-sidebar {
    right: 2px;
    top: 48%;
    gap: 6px;
  }
  .progress-track-wrap {
    padding: 12px 14px;
    margin: -12px -14px;
  }
  .progress-track {
    height: 150px;
  }
  .progress-labels {
    font-size: 9px;
  }

  /* Bottom sheet : la fiche occupe toute la largeur utile, le rail reste visible à droite */
  .hud-bottom-area {
    margin-right: 0;
    padding-right: 26px;
    align-items: stretch;
    gap: 8px;
  }
  .node-editorial-card {
    max-width: 100%;
    padding: 8px 14px 14px;
    border-radius: 16px;
    background: linear-gradient(180deg, rgba(16, 21, 31, 0.97), rgba(8, 11, 17, 0.98));
    max-height: 60dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    transition: max-height 0.25s ease, padding 0.25s ease;
  }
  .node-editorial-card.is-dragging {
    transition: none;
  }
  .node-editorial-card.is-collapsed {
    padding-bottom: 8px;
  }
  .node-editorial-card.is-collapsed .card-body-grid,
  .node-editorial-card.is-collapsed .card-footer-row {
    display: none;
  }
  .node-editorial-card.is-collapsed .card-top-row {
    margin-bottom: 0;
    border-bottom: none;
    padding-bottom: 0;
  }
  .sheet-handle {
    display: flex;
    justify-content: center;
    padding: 6px 0 10px;
    cursor: grab;
    touch-action: none;
  }
  .sheet-handle span {
    width: 42px;
    height: 4px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.28);
  }
  .card-top-row {
    margin-bottom: 10px;
    padding-bottom: 8px;
  }
  .card-body-grid {
    gap: 12px;
    margin-bottom: 10px;
  }
  .card-item-title {
    font-size: 1rem;
  }
  .card-item-text {
    font-size: 13px;
    line-height: 1.5;
    -webkit-line-clamp: 5;
  }
  .card-thumb-box img {
    width: 62px;
    height: 84px;
  }
  .card-footer-row {
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 9px;
  }
  .wiki-external-link {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
  }
  .bookmark-action-btn {
    min-height: 44px;
    padding: 8px 12px;
  }
  .card-close-x {
    width: 44px;
    height: 44px;
  }

  /* L'aide d'accueil s'insère au-dessus de la fiche, sans jamais la recouvrir */
  .hud-onboarding {
    position: static;
    order: -1;
    transform: none;
    width: 100%;
    max-width: none;
    align-self: stretch;
    padding: 7px 12px;
    border-radius: 12px;
    font-size: 11.5px;
    line-height: 1.35;
    background: rgba(10, 14, 21, 0.8);
  }
  .onboarding-line.onboarding-desktop {
    display: none;
  }
  .onboarding-line.onboarding-mobile {
    display: flex;
  }
  .onboarding-mobile > span {
    flex-shrink: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hud-slide-enter-active,
  .hud-slide-leave-active,
  .fade-hint-leave-active,
  .progress-thumb,
  .era-marker {
    transition-duration: 0.01ms;
  }
  .hud-spinner {
    animation-duration: 2s;
  }
}
</style>
