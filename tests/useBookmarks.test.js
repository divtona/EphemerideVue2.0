import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const STORAGE_KEY = 'ephemeride_bookmarks'

const createStorage = (initial = {}) => {
  const store = new Map(Object.entries(initial))
  return {
    getItem: vi.fn((key) => (store.has(key) ? store.get(key) : null)),
    setItem: vi.fn((key, value) => { store.set(key, String(value)) }),
    removeItem: vi.fn((key) => { store.delete(key) }),
    clear: vi.fn(() => { store.clear() })
  }
}

const importFresh = async () => {
  vi.resetModules()
  return import('../src/composables/useBookmarks.js')
}

beforeEach(() => {
  vi.stubGlobal('window', { addEventListener: vi.fn() })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useBookmarks.js — validation et état partagé', () => {
  it('tolère un JSON corrompu sans planter', async () => {
    vi.stubGlobal('localStorage', createStorage({ [STORAGE_KEY]: '{not json' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { useBookmarks } = await importFresh()
    const { bookmarks } = useBookmarks()
    expect(bookmarks.value).toEqual([])
  })

  it('filtre les entrées invalides, déduplique et neutralise les URLs dangereuses', async () => {
    const raw = [
      {
        id: 'events-1789-ok',
        year: 1789,
        text: 'Événement valide',
        type: 'events',
        pages: [{ title: 'Bastille', wiki_url: 'javascript:alert(1)', thumbnail: 'javascript:evil()' }]
      },
      {
        id: 'events-1789-ok',
        year: 1789,
        text: 'Doublon',
        type: 'events',
        pages: []
      },
      { id: 'bad-type', year: 1800, text: 'Type inconnu', type: 'autre', pages: [] },
      { id: 'no-text', year: 1800, text: '', type: 'births', pages: [] },
      { id: 'no-year', year: null, text: 'Sans année', type: 'deaths', pages: [] }
    ]
    vi.stubGlobal('localStorage', createStorage({ [STORAGE_KEY]: JSON.stringify(raw) }))
    const { useBookmarks } = await importFresh()
    const { bookmarks } = useBookmarks()

    expect(bookmarks.value).toHaveLength(1)
    expect(bookmarks.value[0].id).toBe('events-1789-ok')
    expect(bookmarks.value[0].pages[0].wiki_url).toBeNull()
    expect(bookmarks.value[0].pages[0].thumbnail).toBeNull()
  })

  it('partage le même état entre deux appels et persiste les ajouts/suppressions', async () => {
    const storage = createStorage()
    vi.stubGlobal('localStorage', storage)
    const { useBookmarks } = await importFresh()
    const first = useBookmarks()
    const second = useBookmarks()

    const event = {
      id: 'events-1969-lune',
      year: 1969,
      text: 'Premiers pas sur la Lune.',
      type: 'events',
      pages: [{ title: 'Apollo 11', wiki_url: 'https://fr.wikipedia.org/wiki/Apollo_11', thumbnail: null }]
    }

    expect(first.isBookmarked(event)).toBe(false)
    first.toggleBookmark(event)
    expect(second.isBookmarked(event)).toBe(true)
    expect(second.bookmarks.value).toHaveLength(1)
    expect(storage.setItem).toHaveBeenCalled()

    second.toggleBookmark(event)
    expect(first.isBookmarked(event)).toBe(false)
    expect(first.bookmarks.value).toHaveLength(0)
  })

  it('génère un identifiant de repli pour les anciens favoris', async () => {
    const raw = [{ year: 1453, text: 'Chute de Constantinople', type: 'events', pages: [] }]
    vi.stubGlobal('localStorage', createStorage({ [STORAGE_KEY]: JSON.stringify(raw) }))
    const { useBookmarks } = await importFresh()
    const { bookmarks } = useBookmarks()
    expect(bookmarks.value).toHaveLength(1)
    expect(bookmarks.value[0].id).toMatch(/^events-1453-/)
  })
})
