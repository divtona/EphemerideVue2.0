import { ref, computed } from 'vue'
import { createItemId } from '../utils/itemId.js'

const STORAGE_KEY = 'ephemeride_bookmarks'
const VALID_TYPES = new Set(['events', 'births', 'deaths'])
const MAX_BOOKMARKS = 300

const isSafeUrl = (url) => {
  if (typeof url !== 'string' || url.length === 0) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

const sanitizePage = (page) => {
  if (!page || typeof page !== 'object') return null
  const title = typeof page.title === 'string' ? page.title.trim() : ''
  if (!title) return null
  const thumbnail = isSafeUrl(page.thumbnail)
  const wikiUrl = isSafeUrl(page.wiki_url)
  return { title, thumbnail, wiki_url: wikiUrl }
}

const sanitizeBookmark = (raw) => {
  if (!raw || typeof raw !== 'object') return null
  const type = VALID_TYPES.has(raw.type) ? raw.type : null
  if (!type) return null
  if (raw.year === null || raw.year === undefined || raw.year === '') return null
  const year = Number(raw.year)
  if (!Number.isFinite(year)) return null
  const text = typeof raw.text === 'string' ? raw.text.trim() : ''
  if (!text) return null
  const pages = Array.isArray(raw.pages)
    ? raw.pages.map(sanitizePage).filter(Boolean)
    : []
  const id = typeof raw.id === 'string' && raw.id.length > 0 && raw.id.length < 200
    ? raw.id
    : createItemId({ year, text, pages }, type)
  return {
    id,
    year,
    text,
    type,
    pages,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString()
  }
}

// État partagé au niveau module (singleton réactif) : tous les composants
// voient les mêmes favoris sans prop drilling.
const bookmarks = ref([])
const bookmarkedIds = computed(() => new Set(bookmarks.value.map(b => b.id)))
let loaded = false

const persist = () => {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks.value))
  } catch (e) {
    console.error('Failed to save bookmarks to localStorage', e)
  }
}

const load = () => {
  if (loaded) return
  loaded = true
  if (typeof localStorage === 'undefined') return
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return
    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed)) return
    const seen = new Set()
    const valid = []
    for (const raw of parsed) {
      const item = sanitizeBookmark(raw)
      if (!item || seen.has(item.id)) continue
      seen.add(item.id)
      valid.push(item)
      if (valid.length >= MAX_BOOKMARKS) break
    }
    // Migration douce : on réécrit uniquement si des entrées ont été écartées.
    const changed = valid.length !== parsed.length
    bookmarks.value = valid
    if (changed) persist()
  } catch (e) {
    console.error('Failed to load bookmarks from localStorage', e)
    bookmarks.value = []
  }
}

if (typeof window !== 'undefined') {
  load()
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      loaded = false
      load()
    }
  })
}

const itemId = (item) => {
  if (!item || typeof item !== 'object') return ''
  if (typeof item.id === 'string' && item.id) return item.id
  return createItemId(item, item.type || 'events')
}

export function useBookmarks() {
  load()

  const isBookmarked = (item) => bookmarkedIds.value.has(itemId(item))

  const toggleBookmark = (item) => {
    const id = itemId(item)
    if (!id) return
    const index = bookmarks.value.findIndex(b => b.id === id)
    if (index >= 0) {
      bookmarks.value.splice(index, 1)
      persist()
      return
    }
    const sanitized = sanitizeBookmark({ ...item, id })
    if (!sanitized) return
    if (bookmarks.value.length >= MAX_BOOKMARKS) {
      bookmarks.value.shift()
    }
    bookmarks.value.push(sanitized)
    persist()
  }

  const removeBookmark = (item) => {
    const id = itemId(item)
    const index = bookmarks.value.findIndex(b => b.id === id)
    if (index >= 0) {
      bookmarks.value.splice(index, 1)
      persist()
    }
  }

  return {
    bookmarks,
    bookmarkedIds,
    isBookmarked,
    toggleBookmark,
    removeBookmark
  }
}
