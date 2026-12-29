import { ref, onScopeDispose } from 'vue'
import { fetchOnThisDay, prefetchOnThisDay } from '../services/wikipedia.js'

const EMPTY_DATA = () => ({ events: [], births: [], deaths: [] })

export function useEphemeride() {
  const dateISO = ref('')
  const donnees = ref(EMPTY_DATA())
  const chargement = ref(false)
  const erreur = ref(null)
  let abortController = null
  // Jeton de requête : seule la requête la plus récente peut modifier l'état.
  let currentRequestId = 0

  const parseISODate = (iso) => {
    const [yyyy, mm, dd] = iso.split('-').map(Number)
    return { yyyy, mm, dd }
  }

  const joursMois = (year, month) => new Date(year, month, 0).getDate()

  const estDateValide = (iso) => {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
    const { yyyy, mm, dd } = parseISODate(iso)
    if (!Number.isInteger(yyyy) || !Number.isInteger(mm) || !Number.isInteger(dd)) return false
    if (mm < 1 || mm > 12) return false
    const maxDays = joursMois(yyyy, mm)
    return dd >= 1 && dd <= maxDays
  }

  const todayISO = () => {
    const today = new Date()
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  }

  /** Lit ?date= dans l'URL ; retombe sur aujourd'hui si absent ou invalide. */
  const lireDateDepuisURL = () => {
    if (typeof window === 'undefined') return todayISO()
    const param = new URLSearchParams(window.location.search).get('date')
    return param && estDateValide(param) ? param : todayISO()
  }

  /** Synchronise l'URL (?date=YYYY-MM-DD) sans empiler l'historique. */
  const syncUrlDate = (iso) => {
    if (typeof window === 'undefined' || !window.history?.replaceState) return
    const url = new URL(window.location.href)
    url.searchParams.set('date', iso)
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const annulerRequeteEnCours = () => {
    currentRequestId++
    if (abortController) {
      abortController.abort()
      abortController = null
    }
  }

  const prefetchAdjacent = (mm, dd) => {
    if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return
    const year = 2024 // année bissextile : couvre le 29 février
    const dates = [
      new Date(year, mm - 1, dd - 1),
      new Date(year, mm - 1, dd + 1)
    ]
    const schedule = typeof window !== 'undefined' && 'requestIdleCallback' in window
      ? window.requestIdleCallback.bind(window)
      : (cb) => setTimeout(cb, 800)
    schedule(() => {
      dates.forEach((d) => {
        prefetchOnThisDay(d.getMonth() + 1, d.getDate())
      })
    })
  }

  const changerDate = async (newISO) => {
    if (!newISO) return

    // Toute nouvelle demande (même invalide) annule la requête précédente.
    annulerRequeteEnCours()
    const requestId = currentRequestId

    if (!estDateValide(newISO)) {
      chargement.value = false
      erreur.value = 'Date invalide pour ce mois.'
      donnees.value = EMPTY_DATA()
      return
    }

    const { mm, dd } = parseISODate(newISO)
    dateISO.value = newISO
    syncUrlDate(newISO)
    // Purge immédiate : aucune donnée de la date précédente sous la nouvelle date.
    donnees.value = EMPTY_DATA()

    const controller = new AbortController()
    abortController = controller
    chargement.value = true
    erreur.value = null

    try {
      const result = await fetchOnThisDay(mm, dd, controller.signal)
      if (requestId !== currentRequestId) return
      donnees.value = result
      if (result.failedTypes?.length) {
        erreur.value = "Certaines catégories n'ont pas pu être chargées. Réessayez."
      } else {
        prefetchAdjacent(mm, dd)
      }
    } catch (e) {
      if (requestId !== currentRequestId) return
      if (e.name !== 'AbortError') {
        erreur.value = 'Impossible de charger les archives pour cette date. Vérifiez votre connexion.'
        console.error(e)
      }
    } finally {
      if (requestId === currentRequestId) {
        chargement.value = false
        if (abortController === controller) abortController = null
      }
    }
  }

  const naviguerJours = (delta) => {
    if (!dateISO.value) return
    const { yyyy, mm, dd } = parseISODate(dateISO.value)
    const d = new Date(yyyy, mm - 1, dd + delta)
    const ny = d.getFullYear()
    const nm = String(d.getMonth() + 1).padStart(2, '0')
    const nd = String(d.getDate()).padStart(2, '0')
    changerDate(`${ny}-${nm}-${nd}`)
  }

  const allerAujourdhui = () => changerDate(todayISO())

  /** Point d'entrée au démarrage : ?date= prioritaire, sinon aujourd'hui. */
  const initialiserDate = () => changerDate(lireDateDepuisURL())

  const reessayer = () => {
    if (dateISO.value) {
      changerDate(dateISO.value)
    }
  }

  // Annule toute requête en vol lorsque le composant appelant est démonté.
  onScopeDispose(() => {
    annulerRequeteEnCours()
  })

  return {
    dateISO,
    donnees,
    chargement,
    erreur,
    changerDate,
    naviguerJours,
    allerAujourdhui,
    initialiserDate,
    reessayer
  }
}
