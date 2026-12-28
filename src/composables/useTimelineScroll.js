import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

export function useTimelineScroll(totalItems, itemHeight = 4) {
  const scrollProgress = ref(0) // 0 to 1
  const currentScrollY = ref(0)
  const maxScrollY = computed(() => {
    const count = Array.isArray(totalItems.value) ? totalItems.value.length : 0
    return Math.max(0, (count - 1) * itemHeight)
  })

  let targetY = 0
  let currentY = 0
  let isThrottled = false

  const setProgress = (p) => {
    const clamped = Math.max(0, Math.min(1, p))
    scrollProgress.value = clamped
    targetY = clamped * maxScrollY.value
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

  const handleKeydown = (e) => {
    const step = itemHeight
    if (['ArrowDown', 'PageDown'].includes(e.key)) {
      targetY = Math.min(maxScrollY.value, targetY + step)
    } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
      targetY = Math.max(0, targetY - step)
    } else if (e.key === 'Home') {
      targetY = 0
    } else if (e.key === 'End') {
      targetY = maxScrollY.value
    } else {
      return
    }
    if (maxScrollY.value > 0) {
      scrollProgress.value = targetY / maxScrollY.value
    }
  }

  const update = () => {
    // Lerp damping for smooth camera motion
    currentY += (targetY - currentY) * 0.1
    currentScrollY.value = currentY
    if (maxScrollY.value > 0) {
      scrollProgress.value = currentY / maxScrollY.value
    }
  }

  return {
    scrollProgress,
    currentScrollY,
    maxScrollY,
    setProgress,
    scrollToTop,
    scrollToBottom,
    handleWheel,
    handleKeydown,
    update
  }
}
