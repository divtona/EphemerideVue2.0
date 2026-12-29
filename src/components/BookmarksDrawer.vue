<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="isOpen" class="drawer-backdrop" @click="$emit('close')">
        <aside
          ref="drawerRef"
          class="bookmarks-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bookmarks-title"
          @click.stop
        >
          <div class="drawer-header">
            <div>
              <span class="drawer-kicker">Votre collection</span>
              <h2 id="bookmarks-title" class="drawer-title">Favoris historiques</h2>
            </div>
            <button
              ref="closeButtonRef"
              type="button"
              class="drawer-close"
              @click="$emit('close')"
              aria-label="Fermer le tiroir des favoris"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                <line x1="3" y1="3" x2="13" y2="13" />
                <line x1="13" y1="3" x2="3" y2="13" />
              </svg>
            </button>
          </div>

          <div class="drawer-body">
            <div v-if="bookmarks.length === 0" class="drawer-empty">
              <div class="drawer-empty-icon" aria-hidden="true">★</div>
              <p>Aucun événement mis en favori.</p>
              <span class="drawer-empty-hint">Touchez l'étoile d'un événement pendant votre voyage pour le retrouver ici.</span>
            </div>

            <ul v-else class="drawer-list">
              <li v-for="item in bookmarks" :key="item.id" class="bookmark-item">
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
                    Wikipédia ↗
                  </a>
                  <button
                    type="button"
                    class="remove-bookmark"
                    :aria-label="`Supprimer le favori : ${item.text}`"
                    @click="removeBookmark(item)"
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { useBookmarks } from '../composables/useBookmarks.js'

const props = defineProps({
  isOpen: { type: Boolean, default: false }
})

const emit = defineEmits(['close'])

const { bookmarks, removeBookmark } = useBookmarks()

const drawerRef = ref(null)
const closeButtonRef = ref(null)
let previouslyFocused = null

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',')

const getFocusable = () => {
  if (!drawerRef.value) return []
  return Array.from(drawerRef.value.querySelectorAll(focusableSelector))
}

const onKeydown = (e) => {
  if (!props.isOpen) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
    return
  }
  if (e.key !== 'Tab') return
  const focusable = getFocusable()
  if (focusable.length === 0) {
    e.preventDefault()
    return
  }
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

watch(() => props.isOpen, async (open) => {
  if (typeof document === 'undefined') return
  if (open) {
    previouslyFocused = document.activeElement
    document.addEventListener('keydown', onKeydown)
    document.body.style.overflow = 'hidden'
    await nextTick()
    closeButtonRef.value?.focus()
  } else {
    document.removeEventListener('keydown', onKeydown)
    document.body.style.overflow = ''
    if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
      previouslyFocused.focus()
    }
    previouslyFocused = null
  }
})

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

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
  background: rgba(4, 6, 10, 0.62);
  backdrop-filter: blur(6px);
  /* Au-dessus de la scène 3D (Interactive3DWorld z-index: 1000) */
  z-index: 2000;
  display: flex;
  justify-content: flex-end;
}

.bookmarks-drawer {
  width: 100%;
  max-width: 420px;
  background: linear-gradient(180deg, rgba(16, 20, 28, 0.98), rgba(8, 11, 17, 0.99));
  color: var(--color-text);
  height: 100%;
  display: flex;
  flex-direction: column;
  border-left: 1px solid rgba(247, 211, 88, 0.25);
  box-shadow: -12px 0 48px rgba(0, 0, 0, 0.55);
  padding-bottom: env(safe-area-inset-bottom);
}

.drawer-header {
  padding: var(--space-6);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  background: rgba(255, 255, 255, 0.02);
}

.drawer-kicker {
  display: block;
  font-family: var(--font-ui);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-accent-gold, #f7d358);
  margin-bottom: 4px;
}

.drawer-title {
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 700;
  color: #fff;
}

.drawer-close {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
  color: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.drawer-close:hover,
.drawer-close:focus-visible {
  background: rgba(247, 211, 88, 0.16);
  color: #f7d358;
  outline: none;
}

.drawer-close svg {
  width: 16px;
  height: 16px;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-6);
  -webkit-overflow-scrolling: touch;
}

.drawer-empty {
  text-align: center;
  padding: var(--space-12) var(--space-4);
  color: rgba(255, 255, 255, 0.75);
  font-family: var(--font-body);
}

.drawer-empty-icon {
  font-size: 2rem;
  color: #f7d358;
  margin-bottom: 10px;
  opacity: 0.8;
}

.drawer-empty-hint {
  display: block;
  font-family: var(--font-ui);
  font-size: 13px;
  color: rgba(255, 255, 255, 0.5);
  margin-top: var(--space-2);
  line-height: 1.5;
}

.drawer-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
}

.bookmark-item {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  transition: border-color var(--transition-fast), background var(--transition-fast);
}

.bookmark-item:hover {
  border-color: rgba(247, 211, 88, 0.35);
  background: rgba(255, 255, 255, 0.06);
}

.bookmark-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.bookmark-year {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.15rem;
}

.type-events { color: #7eb3ff; }
.type-births { color: #34d399; }
.type-deaths { color: #f87171; }

.bookmark-type-label {
  font-family: var(--font-ui);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgba(255, 255, 255, 0.5);
}

.bookmark-text {
  font-family: var(--font-body);
  font-size: 15px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.86);
}

.bookmark-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-1);
  padding-top: var(--space-2);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-family: var(--font-ui);
  font-size: 13px;
}

.bookmark-link {
  color: #7eb3ff;
  font-weight: 600;
}

.bookmark-link:hover,
.bookmark-link:focus-visible {
  text-decoration: underline;
  outline: none;
}

.remove-bookmark {
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 6px;
  transition: color var(--transition-fast), background var(--transition-fast);
}

.remove-bookmark:hover,
.remove-bookmark:focus-visible {
  color: #ff8a8a;
  background: rgba(255, 90, 90, 0.1);
  outline: none;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 200ms ease;
}

.drawer-enter-active .bookmarks-drawer,
.drawer-leave-active .bookmarks-drawer {
  transition: transform 260ms cubic-bezier(0.16, 1, 0.3, 1);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .bookmarks-drawer,
.drawer-leave-to .bookmarks-drawer {
  transform: translateX(100%);
}

@media (max-width: 768px) {
  .drawer-header,
  .drawer-body {
    padding: var(--space-4);
  }
  .drawer-close {
    width: 44px;
    height: 44px;
  }
  .bookmark-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .remove-bookmark {
    min-height: 44px;
    padding: 8px 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active,
  .drawer-enter-active .bookmarks-drawer,
  .drawer-leave-active .bookmarks-drawer {
    transition-duration: 0.01ms;
  }
}
</style>
