<template>
  <aside v-if="item" class="featured-gazette" aria-label="Événement à la une">
    <div class="featured-header-row">
      <div class="featured-badge">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6"/>
          <circle cx="8" cy="8" r="2" fill="currentColor"/>
        </svg>
        <span>À la une · Fait marquant</span>
      </div>
      <div class="featured-rule" aria-hidden="true"></div>
    </div>

    <div class="featured-content">
      <div class="featured-meta">
        <span class="featured-year">{{ item.year }}</span>
      </div>

      <div class="featured-body">
        <div v-if="item.pages?.[0]?.thumbnail" class="featured-media">
          <div class="archive-frame">
            <img
              :src="item.pages[0].thumbnail"
              :alt="item.pages[0].title"
              class="featured-thumb"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>

        <div class="featured-text-block">
          <h2 class="featured-title" v-if="item.pages?.[0]?.title">{{ item.pages[0].title }}</h2>
          <p class="featured-description">{{ item.text }}</p>

          <div class="featured-actions">
            <a
              v-if="item.pages?.[0]?.wiki_url"
              :href="item.pages[0].wiki_url"
              target="_blank"
              rel="noopener noreferrer"
              class="featured-link"
              :aria-label="`Lire l'article complet : ${item.pages[0].title || 'Wikipédia'}`"
            >
              <span>Lire l'article complet</span>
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
    </div>
  </aside>
</template>

<script setup>
defineProps({
  item: { type: Object, default: null },
  type: { type: String, default: 'events' },
  isBookmarked: { type: Function, required: true }
})

defineEmits(['toggle-bookmark'])
</script>

<style scoped>
.featured-gazette {
  background: var(--color-bg-card);
  border: 2px solid var(--color-text);
  border-radius: var(--radius-lg);
  padding: var(--space-6) var(--space-8);
  margin-bottom: var(--space-8);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
  position: relative;
  transform: perspective(1000px) rotateX(0deg) rotateY(0deg);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
  transform-style: preserve-3d;
}

.featured-gazette:hover {
  transform: perspective(1000px) rotateX(1deg) rotateY(-0.5deg) translateY(-4px);
  box-shadow: 0 14px 28px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.05);
}

.featured-gazette::before {
  content: '';
  position: absolute;
  top: 4px;
  left: 4px;
  right: 4px;
  bottom: 4px;
  border: 1px solid var(--color-border);
  pointer-events: none;
  border-radius: calc(var(--radius-lg) - 2px);
}

.featured-header-row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.featured-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--color-hero-bg);
  background: var(--color-bg-section);
  padding: 4px var(--space-3);
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  flex-shrink: 0;
}

.featured-badge svg {
  width: 14px;
  height: 14px;
  color: var(--color-accent);
}

.featured-rule {
  flex: 1;
  height: 1px;
  background: var(--color-text);
}

.featured-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.featured-year {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-accent);
  letter-spacing: -0.01em;
}

.featured-body {
  display: flex;
  gap: var(--space-6);
  align-items: flex-start;
}

.archive-frame {
  padding: 6px;
  background: #F4F1EA;
  border: 1px solid var(--color-border);
  box-shadow: 3px 3px 8px rgba(0, 0, 0, 0.1);
  border-radius: var(--radius-sm);
  transform: translateZ(15px);
  transition: transform var(--transition-base);
}

.archive-frame:hover {
  transform: translateZ(25px) scale(1.02);
}

.featured-thumb {
  width: 110px;
  height: 130px;
  object-fit: cover;
  display: block;
}

.featured-text-block {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.featured-title {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-text);
  line-height: 1.2;
}

.featured-description {
  font-family: var(--font-body);
  font-size: 18px;
  line-height: 1.65;
  color: var(--color-text);
}

.featured-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px dashed var(--color-border);
}

.featured-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 600;
  color: var(--color-accent);
  transition: opacity var(--transition-fast);
}

.featured-link:hover {
  opacity: 0.8;
}

.featured-link svg {
  width: 12px;
  height: 12px;
}

.bookmark-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-light);
  border-radius: var(--radius-full);
  transition: all var(--transition-fast);
  background: var(--color-bg-section);
  border: 1px solid var(--color-border);
}

.bookmark-btn:hover {
  color: var(--color-accent);
  background: var(--color-accent-dim);
  border-color: var(--color-accent);
}

.bookmark-btn.active {
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.bookmark-btn svg {
  width: 15px;
  height: 15px;
}

@media (max-width: 640px) {
  .featured-gazette {
    padding: var(--space-4);
  }

  .featured-body {
    flex-direction: column;
  }

  .featured-thumb {
    width: 100%;
    height: 160px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .featured-gazette,
  .featured-gazette:hover,
  .archive-frame,
  .archive-frame:hover {
    transform: none !important;
    transition: none !important;
  }
}
</style>