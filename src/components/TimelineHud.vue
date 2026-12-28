<template>
  <div class="timeline-hud">
    <!-- Top Bar: Brand, Date Navigation, Category Filters & Bookmarks -->
    <header class="hud-top-bar">
      <div class="hud-brand-group">
        <div class="hud-brand">
          <span class="hud-dot"></span>
          <span class="hud-title">Éphéméride</span>
          <span class="hud-date-sep" aria-hidden="true">·</span>
          <span class="hud-date-label">{{ formattedDate }}</span>
        </div>

        <div class="hud-date-nav">
          <button type="button" class="hud-icon-btn" @click="$emit('prev-day')" title="Jour précédent">
            ‹
          </button>
          <button type="button" class="hud-pill-btn" @click="$emit('today')" title="Aujourd'hui">
            Aujourd'hui
          </button>
          <button type="button" class="hud-icon-btn" @click="$emit('next-day')" title="Jour suivant">
            ›
          </button>
          <button type="button" class="hud-icon-btn" @click="openPicker" title="Choisir une date">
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
        <button type="button" class="hud-pill-btn" @click="$emit('scroll-top')" title="Début">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="19 20 9 12 19 4 19 20"></polygon>
            <line x1="5" y1="4" x2="5" y2="20"></line>
          </svg>
        </button>
        <button type="button" class="hud-pill-btn" @click="$emit('scroll-bottom')" title="Fin">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="5 4 15 12 5 20 5 4"></polygon>
            <line x1="19" y1="4" x2="19" y2="20"></line>
          </svg>
        </button>
        <button type="button" class="hud-bookmark-btn" @click="$emit('toggle-bookmarks')">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 inline-block" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
          <span>Favoris</span>
          <span v-if="bookmarkCount > 0" class="hud-badge">{{ bookmarkCount }}</span>
        </button>
      </div>
    </header>

    <!-- Loading / Error Banner -->
    <div v-if="loading || error" class="hud-status-overlay">
      <div v-if="loading" class="hud-status-pill">Chargement des archives…</div>
      <div v-else-if="error" class="hud-status-pill hud-status-error">
        <span>{{ error }}</span>
        <button type="button" class="hud-retry-btn" @click="$emit('retry')">Réessayer</button>
      </div>
    </div>

    <!-- Right Scrubber / Progress Bar -->
    <div class="hud-progress-sidebar">
      <div class="progress-track" @click="onTrackClick" ref="trackRef">
        <div class="progress-fill" :style="{ height: `${progress * 100}%` }"></div>
        <div class="progress-thumb" :style="{ bottom: `${progress * 100}%` }">
          <span class="thumb-tooltip">{{ currentYearLabel }}</span>
        </div>
      </div>
      <div class="progress-labels">
        <span class="bound-label">Fin</span>
        <span class="current-counter">{{ currentIndex + 1 }} / {{ totalCount }}</span>
        <span class="bound-label">Début</span>
      </div>
    </div>

    <!-- Bottom Area: Scrollytelling Active Event Card + Auto-hiding Hint -->
    <div class="hud-bottom-area">
      <transition name="hud-slide" mode="out-in">
        <div v-if="displayNode" :key="displayNode.year + (displayNode.pages?.[0]?.title || '')" class="node-editorial-card">
          <div class="card-top-row">
            <div class="card-year-badge">{{ displayNode.year }}</div>
            <span class="card-type-tag">{{ formatType(displayNode.type) }}</span>
            <button v-if="selectedNode" type="button" class="card-close-x" @click="$emit('unselect')" title="Fermer">×</button>
          </div>

          <div class="card-body-grid">
            <div v-if="displayNode.pages?.[0]?.thumbnail" class="card-thumb-box">
              <img :src="displayNode.pages[0].thumbnail" :alt="displayNode.pages[0].title" />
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
              :class="{ bookmarked: isBookmarked(displayNode) }"
              @click="$emit('toggle-bookmark', displayNode)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 inline-block mr-1" width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
              {{ isBookmarked(displayNode) ? 'Dans vos favoris' : 'Ajouter aux favoris' }}
            </button>
          </div>
        </div>
      </transition>

      <transition name="fade-hint">
        <div v-if="!hasScrolled" class="hud-keyboard-hint">
          <span>Glisser ou ↕ pour explorer l'histoire</span>
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  progress: { type: Number, default: 0 },
  totalCount: { type: Number, default: 0 },
  currentIndex: { type: Number, default: 0 },
  currentYearLabel: { type: String, default: '' },
  selectedNode: { type: Object, default: null },
  activeEvent: { type: Object, default: null },
  isBookmarked: { type: Function, required: true },
  isoDate: { type: String, default: '' },
  activeCategory: { type: String, default: 'all' },
  bookmarkCount: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null },
  hasScrolled: { type: Boolean, default: false }
})

const emit = defineEmits([
  'scroll-top',
  'scroll-bottom',
  'set-progress',
  'unselect',
  'toggle-bookmark',
  'prev-day',
  'next-day',
  'today',
  'change-date',
  'update:category',
  'toggle-bookmarks',
  'retry'
])

const categories = [
  { value: 'all', label: 'Tout' },
  { value: 'events', label: 'Événements' },
  { value: 'births', label: 'Naissances' },
  { value: 'deaths', label: 'Décès' }
]

const trackRef = ref(null)
const pickerRef = ref(null)

// Pendant un chargement, aucune fiche (même transitoire) n'est affichée.
const displayNode = computed(() => {
  if (props.loading) return null
  return props.selectedNode || props.activeEvent
})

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

const onTrackClick = (e) => {
  if (!trackRef.value) return
  const rect = trackRef.value.getBoundingClientRect()
  const clickY = e.clientY - rect.top
  const ratio = 1 - Math.max(0, Math.min(1, clickY / rect.height))
  emit('set-progress', ratio)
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
  background: rgba(15, 20, 28, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 8px 16px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(12px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.hud-dot {
  width: 8px;
  height: 8px;
  background: #f7d358;
  border-radius: 50%;
  box-shadow: 0 0 10px #f7d358;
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
}

.hud-date-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(15, 20, 28, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 4px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(10px);
  position: relative;
}

.hud-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: #fff;
  font-size: 15px;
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
  background: rgba(15, 20, 28, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 4px;
  border-radius: var(--radius-full);
  backdrop-filter: blur(10px);
}

.hud-cat-btn {
  padding: 6px 12px;
  border-radius: var(--radius-full);
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  font-weight: 600;
  transition: all 0.15s ease;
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
  padding: 6px 12px;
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

.hud-bookmark-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(15, 20, 28, 0.85);
  border: 1px solid rgba(247, 211, 88, 0.35);
  color: #f7d358;
  padding: 7px 14px;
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

.hud-status-overlay {
  position: absolute;
  top: 84px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: auto;
}

.hud-status-pill {
  background: rgba(15, 20, 28, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 8px 18px;
  border-radius: var(--radius-full);
  font-size: 13px;
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  gap: 10px;
}

.hud-status-error {
  border-color: rgba(255, 90, 90, 0.5);
  color: #ffb4b4;
}

.hud-retry-btn {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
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

.progress-track {
  width: 6px;
  height: 240px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: var(--radius-full);
  position: relative;
  cursor: pointer;
}

.progress-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: #f7d358;
  border-radius: var(--radius-full);
  box-shadow: 0 0 10px rgba(247, 211, 88, 0.6);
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
}

.progress-thumb:hover {
  transform: translate(-50%, 50%) scale(1.2);
}

.thumb-tooltip {
  position: absolute;
  right: 26px;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(15, 20, 28, 0.92);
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
  background: rgba(20, 24, 31, 0.8);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.1);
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
  background: rgba(14, 18, 26, 0.86);
  border: 1px solid rgba(247, 211, 88, 0.3);
  border-radius: 12px;
  padding: 18px 20px;
  max-width: 480px;
  width: 100%;
  color: #f4f5f7;
  backdrop-filter: blur(16px);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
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
  font-size: 1.25rem;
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

.card-close-x {
  margin-left: auto;
  font-size: 20px;
  color: rgba(255, 255, 255, 0.6);
}

.card-close-x:hover {
  color: #fff;
}

.card-body-grid {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  margin-bottom: 14px;
}

.card-thumb-box {
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.2);
  flex-shrink: 0;
}

.card-thumb-box img {
  width: 72px;
  height: 92px;
  object-fit: cover;
  display: block;
}

.card-content-box {
  flex: 1;
  min-width: 0;
}

.card-item-title {
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  color: #fff;
  margin-bottom: 4px;
  line-height: 1.3;
}

.card-item-text {
  font-family: var(--font-body);
  font-size: 14px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.8);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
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
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #fff;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  transition: all 0.15s ease;
}

.bookmark-action-btn.bookmarked {
  background: #f7d358;
  border-color: #f7d358;
  color: #111;
}

.hud-keyboard-hint {
  align-self: center;
  background: rgba(15, 20, 28, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 7px 16px;
  border-radius: var(--radius-full);
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  backdrop-filter: blur(8px);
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
  transition: opacity 0.6s ease;
}
.fade-hint-leave-to {
  opacity: 0;
}

@media (max-width: 768px) {
  .timeline-hud {
    padding: 10px;
    gap: 8px;
  }
  .hud-top-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .hud-brand-group {
    justify-content: space-between;
    width: 100%;
  }
  .hud-brand {
    padding: 6px 12px;
  }
  .hud-categories {
    width: 100%;
    justify-content: center;
    order: 2;
  }
  .hud-quick-actions {
    justify-content: flex-end;
    width: 100%;
  }
  .hud-bottom-area {
    margin-right: 36px;
    align-items: stretch;
  }
  .node-editorial-card {
    max-width: 100%;
    padding: 14px;
  }
  .card-body-grid {
    grid-template-columns: 1fr;
  }
  .card-thumb-box {
    max-height: 140px;
  }
  .hud-progress-sidebar {
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
  }
  .progress-track {
    height: 180px;
  }
}
</style>
