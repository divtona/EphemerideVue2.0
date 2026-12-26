import { ref, watch } from 'vue'

const STORAGE_KEY = 'ephemeride_bookmarks'

export function useBookmarks() {
  const bookmarks = ref([])

  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      bookmarks.value = JSON.parse(saved)
    }
  } catch (e) {
    console.error('Failed to load bookmarks from localStorage', e)
  }

  const saveBookmarks = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks.value))
    } catch (e) {
      console.error('Failed to save bookmarks to localStorage', e)
    }
  }

  const isBookmarked = (item) => {
    return bookmarks.value.some(b => b.text === item.text && b.year === item.year && b.type === item.type)
  }

  const toggleBookmark = (item) => {
    const index = bookmarks.value.findIndex(b => b.text === item.text && b.year === item.year && b.type === item.type)
    if (index >= 0) {
      bookmarks.value.splice(index, 1)
    } else {
      bookmarks.value.push({
        ...item,
        savedAt: new Date().toISOString()
      })
    }
    saveBookmarks()
  }

  const removeBookmark = (item) => {
    const index = bookmarks.value.findIndex(b => b.text === item.text && b.year === item.year && b.type === item.type)
    if (index >= 0) {
      bookmarks.value.splice(index, 1)
      saveBookmarks()
    }
  }

  return {
    bookmarks,
    isBookmarked,
    toggleBookmark,
    removeBookmark
  }
}
