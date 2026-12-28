// Service API Wikimedia REST (On This Day)
const CACHE_KEY_PREFIX = 'ephemeride_cache_'
const memoryCache = new Map()
const REQUEST_TIMEOUT_MS = 10000
const TYPES = ['events', 'births', 'deaths']

const isAbortError = (err) => err?.name === 'AbortError'

/**
 * Combines an optional caller signal with a timeout.
 * Aborts with a TimeoutError when the delay is exceeded, or with the
 * caller's reason when the caller aborts.
 */
function createRequestSignal(signal, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController()
  const onAbort = () => {
    controller.abort(signal?.reason ?? new DOMException('Requête annulée', 'AbortError'))
  }

  if (signal?.aborted) {
    onAbort()
    return { signal: controller.signal, cleanup: () => {} }
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  const timer = setTimeout(() => {
    controller.abort(new DOMException(`Délai dépassé (${timeoutMs} ms)`, 'TimeoutError'))
  }, timeoutMs)

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
  }
}

async function fetchType(type, mm, dd, signal) {
  const response = await fetch(
    `https://fr.wikipedia.org/api/rest_v1/feed/onthisday/${type}/${mm}/${dd}`,
    { signal }
  )
  if (!response.ok) {
    const error = new Error(`Requête « ${type} » échouée (HTTP ${response.status})`)
    error.name = 'WikipediaApiError'
    error.status = response.status
    error.type = type
    throw error
  }
  return response.json()
}

export async function fetchOnThisDay(mm, dd, signal) {
  const cacheKey = `${mm}-${dd}`
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)
  }

  const { signal: requestSignal, cleanup } = createRequestSignal(signal)
  let results
  try {
    results = await Promise.allSettled(
      TYPES.map(type => fetchType(type, mm, dd, requestSignal))
    )
  } finally {
    cleanup()
  }

  // Si l'appelant a annulé entre-temps, ne jamais résoudre avec des données partielles.
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Requête annulée', 'AbortError')
  }

  const result = { events: [], births: [], deaths: [] }
  const failures = []

  TYPES.forEach((type, i) => {
    const settled = results[i]
    if (settled.status === 'rejected') {
      failures.push({ type, error: settled.reason })
      return
    }
    const data = settled.value
    const rawList = data?.[type] || (Array.isArray(data) ? data : [])
    result[type] = rawList
      .filter(item => item && item.year != null)
      .map(item => transformItem(item, type))
  })

  if (failures.length === TYPES.length) {
    // Aucune catégorie n'a abouti : propager l'annulation ou agréger les erreurs.
    const hasNonAbort = failures.some(f => !isAbortError(f.error))
    if (!hasNonAbort) {
      throw failures[0].error
    }
    const details = failures
      .map(f => `${f.type}: ${f.error?.message || 'erreur inconnue'}`)
      .join(' ; ')
    const error = new Error(`Échec du chargement des données Wikipédia (${details})`)
    error.name = 'WikipediaApiError'
    error.failures = failures
    error.cause = failures.find(f => !isAbortError(f.error))?.error
    throw error
  }

  if (failures.length > 0) {
    // Échec partiel : retourner les catégories disponibles et exposer les échecs.
    console.warn(
      `[wikipedia] Échec partiel pour ${mm}/${dd} :`,
      failures.map(f => `${f.type} (${f.error?.message || 'erreur'})`).join(', ')
    )
    Object.defineProperty(result, 'failedTypes', {
      value: failures.map(f => f.type),
      enumerable: false
    })
    return result
  }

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
