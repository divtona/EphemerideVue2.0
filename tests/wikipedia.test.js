import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  fetchOnThisDay,
  isCachedOnThisDay
} from '../src/services/wikipedia.js'

const payload = (year = 1789) => ({
  events: [{ year, text: 'Un événement historique.', pages: [{ title: 'Révolution française', thumbnail: { source: 'https://upload.wikimedia.org/a.jpg' } }] }],
  births: [{ year: 1750, text: 'Une naissance célèbre.', pages: [{ title: 'Personnage' }] }],
  deaths: [{ year: 1800, text: 'Un décès historique.', pages: [] }]
})

const typeFromUrl = (url) => String(url).match(/onthisday\/(events|births|deaths)\//)?.[1]

const okResponse = (data) => ({
  ok: true,
  status: 200,
  json: async () => data
})

const errorResponse = (status = 500) => ({
  ok: false,
  status,
  json: async () => ({})
})

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('wikipedia.js — chargement et robustesse', () => {
  it('charge les trois catégories, normalise les pages et met en cache', async () => {
    const fetchMock = vi.fn((_url) => Promise.resolve(okResponse(payload())))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchOnThisDay(1, 10)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(result.events).toHaveLength(1)
    expect(result.births).toHaveLength(1)
    expect(result.deaths).toHaveLength(1)
    expect(result.events[0].pages[0].wiki_url).toContain('https://fr.wikipedia.org/wiki/')
    expect(result.events[0].id).toMatch(/^events-1789-/)
    expect(isCachedOnThisDay(1, 10)).toBe(true)

    await fetchOnThisDay(1, 10)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('déduplique deux appels concurrents pour la même date', async () => {
    const deferred = new Map()
    const fetchMock = vi.fn((url) => {
      const type = typeFromUrl(url)
      return new Promise((resolve) => {
        deferred.set(type, () => resolve(okResponse(payload())))
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const first = fetchOnThisDay(1, 11)
    const second = fetchOnThisDay(1, 11)
    expect(fetchMock).toHaveBeenCalledTimes(3)

    for (const resolve of deferred.values()) resolve()
    const [a, b] = await Promise.all([first, second])
    expect(a).toBe(b)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('retourne un échec partiel non caché avec failedTypes non énuméré', async () => {
    const fetchMock = vi.fn((url) => {
      const type = typeFromUrl(url)
      if (type === 'births') return Promise.resolve(errorResponse(503))
      return Promise.resolve(okResponse(payload()))
    })
    vi.stubGlobal('fetch', fetchMock)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await fetchOnThisDay(1, 12)
    expect(result.events).toHaveLength(1)
    expect(result.deaths).toHaveLength(1)
    expect(result.failedTypes).toEqual(['births'])
    expect(Object.keys(result)).not.toContain('failedTypes')
    expect(warn).toHaveBeenCalled()
    expect(isCachedOnThisDay(1, 12)).toBe(false)

    await fetchOnThisDay(1, 12)
    expect(fetchMock).toHaveBeenCalledTimes(6)
  })

  it('agrège les erreurs quand les trois catégories échouent', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(errorResponse(500)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchOnThisDay(1, 13)).rejects.toMatchObject({
      name: 'WikipediaApiError'
    })
    try {
      await fetchOnThisDay(1, 13)
    } catch (error) {
      expect(error.failures).toHaveLength(3)
      expect(error.message).toContain('events')
    }
  })

  it('rejette immédiatement si le signal appelant est déjà annulé', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(okResponse(payload())))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()
    controller.abort()

    await expect(fetchOnThisDay(1, 14, controller.signal)).rejects.toMatchObject({
      name: 'AbortError'
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('applique le timeout de 10 secondes', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn((url, options) => new Promise((_, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason))
    }))
    vi.stubGlobal('fetch', fetchMock)

    const outcome = fetchOnThisDay(1, 15).catch((error) => error)
    await vi.advanceTimersByTimeAsync(10000)
    const error = await outcome
    expect(error.name).toBe('WikipediaApiError')
    expect(error.cause?.name).toBe('TimeoutError')
  })
})
