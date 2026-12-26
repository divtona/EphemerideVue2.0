<template>
  <div class="search-filter-bar">
    <div class="search-wrapper">
      <svg class="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="9" cy="9" r="6"/>
        <line x1="13.5" y1="13.5" x2="17" y2="17"/>
      </svg>
      <input
        type="text"
        :value="modelValue"
        @input="$emit('update:modelValue', $event.target.value)"
        placeholder="Rechercher dans les événements, personnages, lieux..."
        class="search-input"
        aria-label="Rechercher dans les événements"
      />
      <button
        v-if="modelValue"
        type="button"
        class="clear-search"
        @click="$emit('update:modelValue', '')"
        title="Effacer la recherche"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <line x1="3" y1="3" x2="13" y2="13"/>
          <line x1="13" y1="3" x2="3" y2="13"/>
        </svg>
      </button>
    </div>

    <div class="category-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="activeCategory === 'all'"
        class="tab-btn"
        :class="{ active: activeCategory === 'all' }"
        @click="$emit('update:category', 'all')"
      >
        Tous
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeCategory === 'events'"
        class="tab-btn"
        :class="{ active: activeCategory === 'events' }"
        @click="$emit('update:category', 'events')"
      >
        Événements
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeCategory === 'births'"
        class="tab-btn"
        :class="{ active: activeCategory === 'births' }"
        @click="$emit('update:category', 'births')"
      >
        Naissances
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeCategory === 'deaths'"
        class="tab-btn"
        :class="{ active: activeCategory === 'deaths' }"
        @click="$emit('update:category', 'deaths')"
      >
        Décès
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, default: '' },
  activeCategory: { type: String, default: 'all' }
})

defineEmits(['update:modelValue', 'update:category'])
</script>

<style scoped>
.search-filter-bar {
  margin-bottom: var(--space-8);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.search-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: var(--space-4);
  width: 16px;
  height: 16px;
  color: var(--color-text-light);
  pointer-events: none;
}

.search-input {
  width: 100%;
  font-family: var(--font-ui);
  font-size: 15px;
  padding: var(--space-3) var(--space-4) var(--space-3) calc(var(--space-4) + 24px);
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text);
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.search-input::placeholder {
  color: var(--color-text-light);
}

.search-input:focus {
  outline: none;
  border-color: var(--color-accent);
  box-shadow: 0 0 0 3px var(--color-accent-dim);
}

.clear-search {
  position: absolute;
  right: var(--space-3);
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-light);
  border-radius: var(--radius-full);
}

.clear-search:hover {
  color: var(--color-text);
  background: var(--color-border);
}

.clear-search svg {
  width: 12px;
  height: 12px;
}

.category-tabs {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  padding-bottom: 2px;
}

.tab-btn {
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-full);
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  white-space: nowrap;
  transition: all var(--transition-fast);
}

.tab-btn:hover {
  border-color: var(--color-border-hover);
  color: var(--color-text);
}

.tab-btn.active {
  background: var(--color-hero-bg);
  color: var(--color-hero-text);
  border-color: var(--color-hero-bg);
  font-weight: 600;
}
</style>
