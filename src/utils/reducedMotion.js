import { ref } from 'vue'

// Singleton réactif : respecte prefers-reduced-motion et suit ses changements.
const query = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null

export const prefersReducedMotion = ref(Boolean(query?.matches))

if (query?.addEventListener) {
  query.addEventListener('change', (event) => {
    prefersReducedMotion.value = event.matches
  })
}

export function useReducedMotion() {
  return prefersReducedMotion
}
