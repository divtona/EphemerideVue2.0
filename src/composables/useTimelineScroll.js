import { ref, computed, watch } from 'vue'

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'])

export function useTimelineScroll(totalItems, itemHeight = 4) {
  const scrollProgress = ref(0) // 0 to 1
  const currentScrollY = ref(0)
  const maxScrollY = computed(() => {
    const count = Array.isArray(totalItems.value) ? totalItems.value.length : 0
    return Math.max(0, (count - 1) * itemHeight)
  })

  let targetY = 0
  let currentY = 0

  // Si la liste rétrécit (filtre, changement de date), on reste dans les bornes.
  watch(maxScrollY, (max) => {
    targetY = Math.max(0, Math.min(max, targetY))
    currentY = Math.max(0, Math.min(max, currentY))
    currentScrollY.value = currentY
    if (max > 0) {
      scrollProgress.value = currentY / max
    } else {
      scrollProgress.value = 0
    }
  })

  const setProgress = (p) => {
    const clamped = Math.max(0, Math.min(1, p))
    scrollProgress.value = clamped
    targetY = clamped * maxScrollY.value
  }

  /** Remise à zéro immédiate (changement de date). */
  const reset = () => {
    targetY = 0
    currentY = 0
    currentScrollY.value = 0
    scrollProgress.value = 0
  }

  const scrollToTop = () => setProgress(0)
  const scrollToBottom = () => setProgress(1)

  const handleWheel = (e) => {
    // Allow natural vertical scroll delta
    targetY += e.deltaY * 0.015
    targetY = Math.max(0, Math.min(maxScrollY.value, targetY))
    if (maxScrollY.value > 0) {
      scrollProgress.value = targetY / maxScrollY.value
    }
  }

  /** Retourne true si la touche a été prise en charge. */
  const handleKeydown = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false
    if (typeof document !== 'undefined') {
      const active = document.activeElement
      if (active && (
        active.isContentEditable ||
        INTERACTIVE_TAGS.has(active.tagName) ||
        active.getAttribute?.('role') === 'slider'
      )) {
        return false
      }
    }

    const step = itemHeight
    let handled = true
    if (['ArrowDown', 'PageDown'].includes(e.key)) {
      targetY = Math.min(maxScrollY.value, targetY + step)
    } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
      targetY = Math.max(0, targetY - step)
    } else if (e.key === 'Home') {
      targetY = 0
    } else if (e.key === 'End') {
      targetY = maxScrollY.value
    } else {
      handled = false
    }

    if (handled) {
      e.preventDefault()
      if (maxScrollY.value > 0) {
        scrollProgress.value = targetY / maxScrollY.value
      }
    }
    return handled
  }

  const update = () => {
    // Lerp damping for smooth camera motion
    targetY = Math.max(0, Math.min(maxScrollY.value, targetY))
    currentY += (targetY - currentY) * 0.1
    currentY = Math.max(0, Math.min(maxScrollY.value, currentY))
    currentScrollY.value = currentY
    if (maxScrollY.value > 0) {
      scrollProgress.value = currentY / maxScrollY.value
    } else {
      scrollProgress.value = 0
    }
  }

  return {
    scrollProgress,
    currentScrollY,
    maxScrollY,
    setProgress,
    reset,
    scrollToTop,
    scrollToBottom,
    handleWheel,
    handleKeydown,
    update
  }
}
