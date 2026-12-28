<template>
  <Teleport to="body">
    <div v-if="isOpen" class="drawer-backdrop" @click="$emit('close')">
      <aside class="bookmarks-drawer" @click.stop aria-label="Favoris historiques">
      <div class="drawer-header">
        <h2 class="drawer-title">Favoris historiques</h2>
        <button type="button" class="drawer-close" @click="$emit('close')" aria-label="Fermer le tiroir">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <line x1="3" y1="3" x2="13" y2="13"/>
            <line x1="13" y1="3" x2="3" y2="13"/>
          </svg>
        </button>
      </div>

      <div class="drawer-body">
        <div v-if="bookmarks.length === 0" class="drawer-empty">
          <p>Aucun événement mis en favori.</p>
          <span class="drawer-empty-hint">Cliquez sur l'icône de favori sur n'importe quel événement pour le retrouver ici.</span>
        </div>

        <div v-else class="drawer-list">
          <div v-for="(item, index) in bookmarks" :key="index" class="bookmark-item">
            <div class="bookmark-meta">
              <span class="bookmark-year" :class="`type-${item.type}`">{{ item.year }}</span>
              <span class="bookmark-type-label">{{ formatType(item.type) }}</span>
            </div>
            <p class="bookmark-text">{{ item.text }}</p>
            <div class="bookmark-actions">
              <a
                v-if="item.pages?.[0]?.wiki_url"
                :href="item.pages[0].wiki_url"
                target="_blank"
                rel="noopener noreferrer"
                class="bookmark-link"
              >
                Wikipédia
              </a>
              <button type="button" class="remove-bookmark" @click="$emit('remove', item)">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      </div>
      </aside>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({
  isOpen: { type: Boolean, default: false },
  bookmarks: { type: Array, default: () => [] }
})

defineEmits(['close', 'remove'])

const formatType = (type) => {
  if (type === 'events') return 'Événement'
  if (type === 'births') return 'Naissance'
  if (type === 'deaths') return 'Décès'
  return ''
}
</script>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(10, 14, 20, 0.5);
  backdrop-filter: blur(2px);
  /* Au-dessus de la scène 3D (Interactive3DWorld z-index: 1000) */
  z-index: 2000;
  display: flex;
  justify-content: flex-end;
  animation: fadeIn 200ms ease;
}

.bookmarks-drawer {
  width: 100%;
  max-width: 420px;
  background: var(--color-bg);
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
  animation: slideIn 250ms ease;
}

.drawer-header {
  padding: var(--space-6);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--color-bg-card);
}

.drawer-title {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 700;
}

.drawer-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
  color: var(--color-text-muted);
}

.drawer-close:hover {
  background: var(--color-border);
  color: var(--color-text);
}

.drawer-close svg {
  width: 16px;
  height: 16px;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-6);
}

.drawer-empty {
  text-align: center;
  padding: var(--space-12) var(--space-4);
  color: var(--color-text-muted);
  font-family: var(--font-body);
}

.drawer-empty-hint {
  display: block;
  font-family: var(--font-ui);
  font-size: 13px;
  color: var(--color-text-light);
  margin-top: var(--space-2);
}

.drawer-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.bookmark-item {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.bookmark-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.bookmark-year {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.1rem;
}

.type-events { color: var(--color-events); }
.type-births { color: var(--color-births); }
.type-deaths { color: var(--color-deaths); }

.bookmark-type-label {
  font-family: var(--font-ui);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-text-light);
}

.bookmark-text {
  font-family: var(--font-body);
  font-size: 16px;
  line-height: 1.5;
  color: var(--color-text);
}

.bookmark-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
  font-family: var(--font-ui);
  font-size: 13px;
}

.bookmark-link {
  color: var(--color-accent);
  font-weight: 500;
}

.bookmark-link:hover {
  text-decoration: underline;
}

.remove-bookmark {
  color: var(--color-text-light);
  font-size: 12px;
}

.remove-bookmark:hover {
  color: #C0392B;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideIn {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}
</style>
