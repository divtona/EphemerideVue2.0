<template>
  <nav class="quick-nav" aria-label="Navigation rapide">
    <div class="quick-nav-inner">
      <div class="nav-date-triggers">
        <button type="button" class="nav-btn" @click="$emit('prev')" title="Jour précédent (Flèche gauche)">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <polyline points="10,3 5,8 10,13"/>
          </svg>
          <span>Hier</span>
        </button>

        <button type="button" class="nav-btn nav-btn--today" @click="$emit('today')" title="Revenir à aujourd'hui">
          Aujourd'hui
        </button>

        <button type="button" class="nav-btn" @click="$emit('next')" title="Jour suivant (Flèche droite)">
          <span>Demain</span>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <polyline points="6,3 11,8 6,13"/>
          </svg>
        </button>
      </div>

      <div class="nav-actions">
        <button type="button" class="nav-btn-3d" @click="$emit('toggle-3d')" title="Explorer en 3D immersive">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
          </svg>
          <span>3D Immersif</span>
        </button>

        <button type="button" class="bookmark-trigger" @click="$emit('toggle-bookmarks')" :aria-expanded="bookmarksOpen">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M3 2h10v12l-5-3-5 3V2z"/>
          </svg>
          <span>Favoris</span>
          <span v-if="bookmarkCount > 0" class="bookmark-count">{{ bookmarkCount }}</span>
        </button>
      </div>
    </div>
  </nav>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'

const props = defineProps({
  bookmarkCount: { type: Number, default: 0 },
  bookmarksOpen: { type: Boolean, default: false }
})

const emit = defineEmits(['prev', 'next', 'today', 'toggle-bookmarks', 'toggle-3d'])

const handleKeydown = (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return
  if (e.key === 'ArrowLeft') {
    emit('prev')
  } else if (e.key === 'ArrowRight') {
    emit('next')
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.quick-nav {
  background: var(--color-bg-card);
  border-bottom: 1px solid var(--color-border);
  padding: var(--space-3) var(--space-4);
  position: sticky;
  top: 0;
  z-index: 10;
  backdrop-filter: blur(8px);
  background-color: rgba(255, 255, 255, 0.9);
}

.quick-nav-inner {
  max-width: var(--content-width);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.nav-date-triggers {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  transition: all var(--transition-fast);
}

.nav-btn svg {
  width: 14px;
  height: 14px;
}

.nav-btn:hover {
  color: var(--color-text);
  border-color: var(--color-border-hover);
  background: var(--color-bg-card);
}

.nav-btn--today {
  font-weight: 600;
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.nav-btn-3d {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 600;
  color: #3668cc;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid rgba(54, 104, 204, 0.3);
  background: rgba(54, 104, 204, 0.06);
  transition: all var(--transition-fast);
}

.nav-btn-3d svg {
  width: 15px;
  height: 15px;
}

.nav-btn-3d:hover {
  background: rgba(54, 104, 204, 0.12);
  border-color: #3668cc;
}

.bookmark-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  transition: all var(--transition-fast);
}

.bookmark-trigger svg {
  width: 15px;
  height: 15px;
  color: var(--color-accent);
}

.bookmark-trigger:hover {
  border-color: var(--color-accent);
  background: var(--color-accent-light);
}

.bookmark-count {
  font-size: 11px;
  font-weight: 700;
  background: var(--color-accent);
  color: #FFFFFF;
  padding: 1px 6px;
  border-radius: var(--radius-full);
}
</style>
