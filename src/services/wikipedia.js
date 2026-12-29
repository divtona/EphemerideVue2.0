// Service API Wikimedia REST (On This Day)
import { createItemId } from '../utils/itemId.js'

const memoryCache = new Map()
const inFlight = new Map()
const REQUEST_TIMEOUT_MS = 10000
const TYPES = ['events', 'births', 'deaths']

/**
 * @typedef {{ title: string, thumbnail: string|null, wiki_url: string|null }} WikiPage
 * @typedef {{ id: string, year: number, text: string, pages: WikiPage[], type: string, failedTypes?: string[] }} EphemerideItem
 */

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

/** Rejette dès que le signal appelant est annulé, sans annuler la requête partagée. */
function waitWithAbort(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Requête annulée', 'AbortError'))
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(signal.reason ?? new DOMException('Requête annulée', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      }
    )
  })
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

async function requestOnThisDay(mm, dd) {
  const { signal: requestSignal, cleanup } = createRequestSignal()
  let results
  try {
    results = await Promise.allSettled(
      TYPES.map(type => fetchType(type, mm, dd, requestSignal))
    )
  } finally {
    cleanup()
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

  return result
}

/**
 * @param {number} mm
 * @param {number} dd
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ events: EphemerideItem[], births: EphemerideItem[], deaths: EphemerideItem[] }>}
 */
export async function fetchOnThisDay(mm, dd, signal) {
  const cacheKey = `${mm}-${dd}`
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)
  }

  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Requête annulée', 'AbortError')
  }

  // Déduplication : une seule requête réseau partagée par date, indépendante
  // des signaux d'annulation individuels des appelants.
  let shared = inFlight.get(cacheKey)
  if (!shared) {
    shared = requestOnThisDay(mm, dd)
      .then((result) => {
        if (!result.failedTypes) {
          memoryCache.set(cacheKey, result)
        }
        return result
      })
      .finally(() => {
        inFlight.delete(cacheKey)
      })
    inFlight.set(cacheKey, shared)
  }

  try {
    return await waitWithAbort(shared, signal)
  } catch (error) {
    if (isAbortError(error)) throw error
    throw error
  }
}

/** Précharge silencieusement une date (utilisé pour J-1 / J+1). */
export function prefetchOnThisDay(mm, dd) {
  if (memoryCache.has(`${mm}-${dd}`) || inFlight.has(`${mm}-${dd}`)) return
  fetchOnThisDay(mm, dd).catch(() => {
    // Préchargement best-effort : les erreurs seront retentées au moment voulu.
  })
}

export function isCachedOnThisDay(mm, dd) {
  return memoryCache.has(`${mm}-${dd}`)
}

/**
 * @param {{ year: number, text?: string, pages?: Array<{ title?: string, thumbnail?: { source?: string } }> }} item
 * @param {string} type
 * @returns {EphemerideItem}
 */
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
    id: createItemId({ year: item.year, text: item.text, pages }, type),
    year: item.year ?? null,
    text: item.text || '',
    pages,
    type
  }
}
