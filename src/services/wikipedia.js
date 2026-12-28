// Service API Wikimedia REST (On This Day)
const CACHE_KEY_PREFIX = 'ephemeride_cache_'
const memoryCache = new Map()

export async function fetchOnThisDay(mm, dd, signal) {
  const cacheKey = `${mm}-${dd}`
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)
  }

  const types = ['events', 'births', 'deaths']
  const fetches = types.map(t =>
    fetch(
      `https://fr.wikipedia.org/api/rest_v1/feed/onthisday/${t}/${mm}/${dd}`,
      { signal }
    ).then(r => (r.ok ? r.json() : Promise.resolve({ [t]: [] })))
  )

  const results = await Promise.allSettled(fetches)
  const result = { events: [], births: [], deaths: [] }

  types.forEach((t, i) => {
    if (results[i].status === 'fulfilled') {
      const data = results[i].value
      const rawList = data[t] || (Array.isArray(data) ? data : [])
      result[t] = rawList
        .filter(item => item && item.year != null)
        .map(item => transformItem(item, t))
    }
  })

  memoryCache.set(cacheKey, result)
  return result
}

function transformItem(item, type) {
  const pages = (item.pages || [])
    .map(page => ({
      title: page.title || '',
      thumbnail: page.thumbnail?.source || null,
      wiki_url: page.title
        ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(page.title)}`
        : null
    }))
    .filter(p => p.title)

  return {
    id: `${type}-${item.year}-${Math.random().toString(36).substr(2, 9)}`,
    year: item.year ?? null,
    text: item.text || '',
    pages,
    type
  }
}
