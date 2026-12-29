import { describe, it, expect, vi, afterEach } from 'vitest'
import { ref, nextTick } from 'vue'
import { useTimelineScroll } from '../src/composables/useTimelineScroll.js'

const items = (n) => Array.from({ length: n }, (_, i) => ({ year: i * 100 }))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useTimelineScroll.js — bornes et clavier', () => {
  it('cale la progression entre 0 et 1', () => {
    const list = ref(items(5))
    const { scrollProgress, setProgress, maxScrollY } = useTimelineScroll(list, 4)

    expect(maxScrollY.value).toBe(16)
    setProgress(2)
    expect(scrollProgress.value).toBe(1)
    setProgress(-1)
    expect(scrollProgress.value).toBe(0)
  })

  it('respecte les bornes quand la liste rétrécit', async () => {
    const list = ref(items(10))
    const { setProgress, scrollProgress, maxScrollY } = useTimelineScroll(list, 4)
    setProgress(1)
    list.value = items(2)
    await nextTick()
    expect(maxScrollY.value).toBe(4)
    expect(scrollProgress.value).toBeLessThanOrEqual(1)
    expect(scrollProgress.value).toBeGreaterThanOrEqual(0)
  })

  it('gère les touches de navigation sans intercepter les modificateurs', () => {
    const list = ref(items(5))
    const { handleKeydown, scrollProgress } = useTimelineScroll(list, 4)

    expect(handleKeydown({ key: 'ArrowDown', ctrlKey: true })).toBe(false)
    expect(handleKeydown({ key: 'a' })).toBe(false)
    expect(handleKeydown({ key: 'End', preventDefault: vi.fn() })).toBe(true)
    expect(scrollProgress.value).toBe(1)
    expect(handleKeydown({ key: 'Home', preventDefault: vi.fn() })).toBe(true)
    expect(scrollProgress.value).toBe(0)
  })

  it('ignore les touches lorsque le focus est dans un champ interactif', () => {
    vi.stubGlobal('document', {
      activeElement: {
        tagName: 'INPUT',
        isContentEditable: false,
        getAttribute: () => null
      }
    })
    const list = ref(items(5))
    const { handleKeydown, scrollProgress } = useTimelineScroll(list, 4)
    expect(handleKeydown({ key: 'End', preventDefault: vi.fn() })).toBe(false)
    expect(scrollProgress.value).toBe(0)
  })
})
