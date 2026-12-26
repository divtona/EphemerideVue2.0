<template>
  <div class="era-filter-bar" role="region" aria-label="Filtre par époque historique">
    <div class="era-label-wrapper">
      <svg class="era-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="8" cy="8" r="6"/>
        <polyline points="8,5 8,8 10.5,10.5"/>
      </svg>
      <span class="era-title">Époque :</span>
    </div>

    <div class="era-buttons" role="tablist">
      <button
        v-for="era in eras"
        :key="era.id"
        type="button"
        role="tab"
        :aria-selected="modelValue === era.id"
        class="era-btn"
        :class="{ active: modelValue === era.id }"
        @click="$emit('update:modelValue', era.id)"
      >
        {{ era.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, default: 'all' }
})

defineEmits(['update:modelValue'])

const eras = [
  { id: 'all', label: 'Toutes' },
  { id: 'ancient', label: 'Antiquité' },
  { id: 'medieval', label: 'Moyen Âge' },
  { id: 'modern', label: 'Époque moderne' },
  { id: '19th', label: 'XIXe s.' },
  { id: '20th', label: 'XXe s.' },
  { id: 'contemporary', label: 'Contemporain' }
]
</script>

<style scoped>
.era-filter-bar {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-6);
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-subtle);
  overflow-x: auto;
}

.era-label-wrapper {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.era-icon {
  width: 14px;
  height: 14px;
}

.era-title {
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.era-buttons {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  white-space: nowrap;
}

.era-btn {
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 500;
  padding: 4px var(--space-3);
  border-radius: var(--radius-full);
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  transition: all var(--transition-fast);
}

.era-btn:hover {
  border-color: var(--color-border-hover);
  color: var(--color-text);
}

.era-btn.active {
  background: var(--color-accent);
  color: #FFFFFF;
  border-color: var(--color-accent);
  font-weight: 600;
}

@media (max-width: 640px) {
  .era-filter-bar {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }
}
</style>