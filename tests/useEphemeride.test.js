import { describe, it, expect, vi, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { useEphemeride } from '../src/composables/useEphemeride.js'

const dataFor = (year) => ({
  events: [{ year, text: `Événement ${year}`, pages: [] }],
  births: [{ year, text: `Naissance ${year}`, pages: [] }],
  deaths: [{ year, text: `Décès ${year}`, pages: [] }]
})

const jsonResponse = (data) => ({ ok: true, status: 200, json: async () => data })

const flush = async () => {
  await new Promise(resolve => setTimeout(resolve, 0))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useEphemeride.js — date, URL et courses', () => {
  it('lit ?date= au démarrage et synchronise l’URL sans empiler l’historique', async () => {
    const replaceState = vi.fn()
    vi.stubGlobal('window', {
      location: { href: 'https://example.test/?date=2024-07-14&utm=1', search: '?date=2024-07-14&utm=1' },
      history: { replaceState },
      requestIdleCallback: (cb) => { cb(); return 1 }
    })
    vi.stubGlobal('navigator', { connection: { saveData: true } })
    vi.stubGlobal('fetch', vi.fn((url) => {
      if (url.includes('/events/')) return Promise.resolve(jsonResponse(dataFor(2024)))
      return Promise.resolve(jsonResponse({}))
    }))
    const scope = effectScope()
    const eph = scope.run(() => useEphemeride())

    eph.initialiserDate()
    await flush()

    expect(eph.dateISO.value).toBe('2024-07-14')
    expect(replaceState).toHaveBeenCalledWith(null, '', '/?date=2024-07-14&utm=1')
    expect(eph.chargement.value).toBe(false)
    expect(eph.donnees.value.events[0].text).toBe('Événement 2024')
    scope.stop()
  })

  it('retombe sur aujourd’hui si la date URL est invalide ou inexistante', async () => {
    vi.stubGlobal('window', {
      location: { href: 'https://example.test/?date=2023-02-29', search: '?date=2023-02-29' },
      history: { replaceState: vi.fn() },
      requestIdleCallback: (cb) => { cb(); return 1 }
    })
    vi.stubGlobal('navigator', { connection: { saveData: true } })
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({}))))
    const scope = effectScope()
    const eph = scope.run(() => useEphemeride())

    eph.initialiserDate()
    await flush()
    expect(eph.dateISO.value).not.toBe('2023-02-29')
    expect(eph.dateISO.value).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    scope.stop()
  })

  it('ignore les réponses obsolètes et purge immédiatement les anciennes données', async () => {
    const pending = new Map()
    vi.stubGlobal('window', {
      location: { href: 'https://example.test/', search: '' },
      history: { replaceState: vi.fn() },
      requestIdleCallback: (cb) => { cb(); return 1 }
    })
    vi.stubGlobal('navigator', { connection: { saveData: true } })
    const fetchMock = vi.fn((url) => {
      const dd = url.match(/\/events\/(\d+)\/(\d+)/)
      const key = `${dd[1]}-${dd[2]}`
      return new Promise((resolve) => {
        if (!pending.has(key)) pending.set(key, [])
        pending.get(key).push(() => resolve(jsonResponse(dataFor(Number(dd[2])))))
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const scope = effectScope()
    const eph = scope.run(() => useEphemeride())

    const first = eph.changerDate('2024-01-01')
    const second = eph.changerDate('2024-02-02')
    expect(eph.dateISO.value).toBe('2024-02-02')
    expect(eph.donnees.value.events).toEqual([])

    // Résoudre la requête la plus récente d'abord, puis l'ancienne
    for (const resolve of pending.get('2-2') || []) resolve()
    await second
    expect(eph.donnees.value.events[0].text).toBe('Événement 2')

    for (const resolve of pending.get('1-1') || []) resolve()
    await first
    expect(eph.dateISO.value).toBe('2024-02-02')
    expect(eph.donnees.value.events[0].text).toBe('Événement 2')
    scope.stop()
  })
})
