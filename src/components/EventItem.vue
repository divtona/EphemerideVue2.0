<template>
  <article class="event-item" :class="`item--${type}`">
    <div class="item-gutter">
      <span class="item-year">{{ item.year }}</span>
    </div>

    <div class="item-content-wrapper">
      <div v-if="item.pages?.[0]?.thumbnail" class="item-media">
        <div class="archive-frame-item">
          <img
            :src="item.pages[0].thumbnail"
            :alt="item.pages[0].title"
            class="item-thumb"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>

      <div class="item-body">
        <p class="item-text">{{ item.text }}</p>

        <div class="item-footer">
          <a
            v-if="item.pages?.[0]?.wiki_url"
            :href="item.pages[0].wiki_url"
            target="_blank"
            rel="noopener noreferrer"
            class="item-link"
            :aria-label="`Lire sur Wikipédia : ${item.pages[0].title}`"
          >
            <span>Lire sur Wikipédia</span>
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="M2 10L10 2M6 2h4v4"/>
            </svg>
          </a>

          <button
            type="button"
            class="bookmark-btn"
            :class="{ active: isBookmarked(item) }"
            @click="$emit('toggle-bookmark', item)"
            :title="isBookmarked(item) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
            :aria-label="isBookmarked(item) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
          >
            <svg viewBox="0 0 16 16" :fill="isBookmarked(item) ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="M3 2h10v12l-5-3-5 3V2z"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup>
defineProps({
  item: { type: Object, required: true },
  type: { type: String, default: 'events' },
  isBookmarked: { type: Function, required: true }
})

defineEmits(['toggle-bookmark'])
</script>

<style scoped>
.event-item {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: var(--space-4);
  padding: var(--space-5) 0;
  border-bottom: 1px solid var(--color-border);
  transition: background var(--transition-fast);
}

.event-item:last-child {
  border-bottom: none;
}

.item-gutter {
  padding-top: 1px;
}

.item-year {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1;
}

.item--events .item-year { color: var(--color-events); }
.item--births .item-year { color: var(--color-births); }
.item--deaths .item-year { color: var(--color-deaths); }

.item-content-wrapper {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  min-width: 0;
}

.item-media {
  flex-shrink: 0;
}

.archive-frame-item {
  padding: 4px;
  background: #F4F1EA;
  border: 1px solid var(--color-border);
  box-shadow: 2px 2px 6px rgba(0, 0, 0, 0.08);
  border-radius: var(--radius-sm);
  transform: perspective(800px) rotateX(0deg) rotateY(0deg) translateZ(0);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.archive-frame-item:hover {
  transform: perspective(800px) rotateX(2deg) rotateY(-2deg) translateZ(8px) translateY(-3px);
  box-shadow: 3px 6px 14px rgba(0, 0, 0, 0.14);
}

.item-thumb {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  display: block;
}

.item-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.item-text {
  font-family: var(--font-body);
  font-size: 18px;
  line-height: 1.6;
  color: var(--color-text);
}

.item-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--color-text-muted);
  transition: color var(--transition-fast);
}

.item--events .item-link:hover { color: var(--color-events); }
.item--births .item-link:hover { color: var(--color-births); }
.item--deaths .item-link:hover { color: var(--color-deaths); }

.item-link svg {
  width: 10px;
  height: 10px;
}

.bookmark-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-light);
  border-radius: var(--radius-full);
  transition: all var(--transition-fast);
}

.bookmark-btn:hover {
  color: var(--color-accent);
  background: var(--color-accent-dim);
}

.bookmark-btn.active {
  color: var(--color-accent);
}

.bookmark-btn svg {
  width: 14px;
  height: 14px;
}

@media (max-width: 640px) {
  .event-item {
    grid-template-columns: 1fr;
    gap: var(--space-2);
  }

  .item-gutter {
    padding-top: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .archive-frame-item,
  .archive-frame-item:hover {
    transform: none !important;
    transition: none !important;
  }
}
</style>