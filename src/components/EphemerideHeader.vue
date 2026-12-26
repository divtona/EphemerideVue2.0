<template>
  <header class="hero">
    <div class="hero-inner">
      <div class="masthead-top">
        <span class="masthead-info">Édition Historique Quotidienne</span>
        <span class="masthead-sep" aria-hidden="true">•</span>
        <span class="masthead-edition">N° {{ dayOfYear }} — {{ anneeNumerique }}</span>
        <span class="masthead-sep" aria-hidden="true">•</span>
        <span class="masthead-day">{{ dayOfYear }}e jour de l'an</span>
      </div>

      <div class="hero-brand">
        <svg class="hero-ornament" viewBox="0 0 24 12" fill="none" aria-hidden="true">
          <line x1="0" y1="6" x2="8" y2="6" stroke="currentColor" stroke-width="1"/>
          <circle cx="12" cy="6" r="2" fill="currentColor"/>
          <line x1="16" y1="6" x2="24" y2="6" stroke="currentColor" stroke-width="1"/>
        </svg>
        <span class="hero-label">Éphéméride Universelle & Archives</span>
        <svg class="hero-ornament" viewBox="0 0 24 12" fill="none" aria-hidden="true">
          <line x1="0" y1="6" x2="8" y2="6" stroke="currentColor" stroke-width="1"/>
          <circle cx="12" cy="6" r="2" fill="currentColor"/>
          <line x1="16" y1="6" x2="24" y2="6" stroke="currentColor" stroke-width="1"/>
        </svg>
      </div>

      <h1 class="hero-date">{{ jourFormate }}</h1>
      <p class="hero-year">{{ anneeFormatee }}</p>

      <div v-if="hasStats" class="hero-stats-ticker" aria-label="Statistiques de la date">
        <span class="stat-item"><strong class="stat-num">{{ stats.events }}</strong> événement{{ stats.events > 1 ? 's' : '' }}</span>
        <span class="stat-dot" aria-hidden="true">•</span>
        <span class="stat-item"><strong class="stat-num">{{ stats.births }}</strong> naissance{{ stats.births > 1 ? 's' : '' }}</span>
        <span class="stat-dot" aria-hidden="true">•</span>
        <span class="stat-item"><strong class="stat-num">{{ stats.deaths }}</strong> décès</span>
      </div>

      <div class="hero-picker">
        <button type="button" class="picker-label" @click="openPicker" aria-haspopup="dialog">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="3" y="4" width="14" height="14" rx="2"/>
            <line x1="7" y1="2" x2="7" y2="6"/>
            <line x1="13" y1="2" x2="13" y2="6"/>
            <line x1="3" y1="9" x2="17" y2="9"/>
          </svg>
          Changer la date
        </button>
        <input
          ref="pickerRef"
          type="date"
          :value="isoDate"
          :max="todayISO"
          @change="handleChange"
          class="picker-input"
          aria-label="Sélectionner une date"
          tabindex="-1"
        />
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  isoDate: { type: String, required: true },
  stats: {
    type: Object,
    default: () => ({ events: 0, births: 0, deaths: 0 })
  }
})

const emit = defineEmits(['change-date'])

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
]

const JOURS = [
  'dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'
]

const parseDate = (iso) => {
  if (!iso) return new Date()
  const [yyyy, mm, dd] = iso.split('-').map(Number)
  return new Date(yyyy, mm - 1, dd)
}

const jourFormate = computed(() => {
  if (!props.isoDate) return ''
  const d = parseDate(props.isoDate)
  return `${d.getDate()} ${MOIS[d.getMonth()]}`
})

const anneeFormatee = computed(() => {
  if (!props.isoDate) return ''
  const d = parseDate(props.isoDate)
  return `${JOURS[d.getDay()]} ${d.getFullYear()}`
})

const anneeNumerique = computed(() => {
  if (!props.isoDate) return new Date().getFullYear()
  return parseDate(props.isoDate).getFullYear()
})

const dayOfYear = computed(() => {
  if (!props.isoDate) return 1
  const d = parseDate(props.isoDate)
  const start = new Date(d.getFullYear(), 0, 0)
  const diff = d - start
  const oneDay = 1000 * 60 * 60 * 24
  return Math.floor(diff / oneDay)
})

const hasStats = computed(() => {
  return props.stats && (props.stats.events > 0 || props.stats.births > 0 || props.stats.deaths > 0)
})

const todayISO = computed(() => {
  const t = new Date()
  const yyyy = t.getFullYear()
  const mm = String(t.getMonth() + 1).padStart(2, '0')
  const dd = String(t.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
})

const pickerRef = ref(null)

const openPicker = () => {
  if (!pickerRef.value) return
  if (typeof pickerRef.value.showPicker === 'function') {
    pickerRef.value.showPicker()
  } else {
    pickerRef.value.click()
  }
}

const handleChange = (e) => {
  emit('change-date', e.target.value)
}
</script>

<style scoped>
.hero {
  background: var(--color-hero-bg);
  color: var(--color-hero-text);
  padding: var(--space-8) var(--space-4) var(--space-10);
  text-align: center;
  border-bottom: 3px double var(--color-accent);
  position: relative;
}

.hero::after {
  content: '';
  position: absolute;
  bottom: 3px;
  left: 0;
  right: 0;
  height: 1px;
  background: rgba(255, 255, 255, 0.15);
}

.hero-inner {
  max-width: var(--content-width);
  margin: 0 auto;
}

.masthead-top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  font-family: var(--font-ui);
  font-size: 11px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--color-hero-muted);
  margin-bottom: var(--space-4);
  opacity: 0.9;
}

.masthead-sep {
  color: var(--color-accent);
}

.hero-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  color: var(--color-accent);
  margin-bottom: var(--space-4);
}

.hero-ornament {
  width: 48px;
  height: 12px;
  opacity: 0.85;
}

.hero-label {
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.25em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.hero-date {
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 7vw, 4.2rem);
  font-weight: 700;
  line-height: 1.1;
  color: var(--color-hero-text);
  margin-bottom: var(--space-2);
  letter-spacing: -0.01em;
}

.hero-year {
  font-family: var(--font-ui);
  font-size: 14px;
  font-weight: 400;
  color: var(--color-hero-muted);
  letter-spacing: 0.05em;
  margin-bottom: var(--space-5);
  text-transform: capitalize;
}

.hero-stats-ticker {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  font-family: var(--font-ui);
  font-size: 12px;
  color: var(--color-hero-muted);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 6px var(--space-4);
  border-radius: var(--radius-full);
  margin-bottom: var(--space-6);
}

.stat-num {
  color: var(--color-hero-text);
  font-weight: 600;
}

.stat-dot {
  color: var(--color-accent);
  opacity: 0.7;
}

.hero-picker {
  display: inline-flex;
  align-items: center;
  position: relative;
}

.picker-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: var(--color-hero-text);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  padding: var(--space-2) var(--space-5);
  border-radius: var(--radius-full);
  cursor: pointer;
  transition: all var(--transition-fast);
  appearance: none;
  -webkit-appearance: none;
}

.picker-label svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  opacity: 0.85;
}

.picker-label:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: var(--color-accent);
}

.picker-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  overflow: hidden;
}
</style>