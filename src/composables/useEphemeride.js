import { ref, computed, onScopeDispose } from 'vue'
import { fetchOnThisDay } from '../services/wikipedia.js'

export function useEphemeride() {
  const dateISO = ref('')
  const donnees = ref({ events: [], births: [], deaths: [] })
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

  const annulerRequeteEnCours = () => {
    currentRequestId++
    if (abortController) {
      abortController.abort()
      abortController = null
    }
  }

  const changerDate = async (newISO) => {
    if (!newISO) return

    // Toute nouvelle demande (même invalide) annule la requête précédente.
    annulerRequeteEnCours()
    const requestId = currentRequestId

    if (!estDateValide(newISO)) {
      chargement.value = false
      erreur.value = "Date invalide pour ce mois."
      donnees.value = { events: [], births: [], deaths: [] }
      return
    }

    const { mm, dd } = parseISODate(newISO)
    dateISO.value = newISO
    // Purge immédiatement les données de la date précédente : aucune donnée
    // obsolète ne doit être affichée sous la nouvelle date pendant le chargement
    // ou en cas d'échec.
    donnees.value = { events: [], births: [], deaths: [] }

    const controller = new AbortController()
    abortController = controller
    chargement.value = true
    erreur.value = null

    try {
      const result = await fetchOnThisDay(mm, dd, controller.signal)
      // Réponse obsolète (une autre date a été demandée entre-temps) : ignorée.
      if (requestId !== currentRequestId) return
      donnees.value = result
      if (result.failedTypes?.length) {
        // Échec partiel : les catégories disponibles restent affichées,
        // l'utilisateur est averti et peut relancer la requête.
        erreur.value = "Certaines catégories n'ont pas pu être chargées. Réessayez."
      }
    } catch (e) {
      if (requestId !== currentRequestId) return
      if (e.name !== 'AbortError') {
        erreur.value = "Impossible de charger les archives pour cette date. Vérifiez votre connexion."
        console.error(e)
      }
    } finally {
      // Seule la requête courante peut éteindre l'indicateur de chargement.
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

  const allerAujourdhui = () => {
    const today = new Date()
    const yyyy = today.getFullYear()
    const mm = String(today.getMonth() + 1).padStart(2, '0')
    const dd = String(today.getDate()).padStart(2, '0')
    changerDate(`${yyyy}-${mm}-${dd}`)
  }

  const reessayer = () => {
    if (dateISO.value) {
      const { mm, dd } = parseISODate(dateISO.value)
      changerDate(dateISO.value)
    }
  }

  const estVide = computed(() => {
    const d = donnees.value
    return (!d.events || d.events.length === 0) &&
           (!d.births || d.births.length === 0) &&
           (!d.deaths || d.deaths.length === 0)
  })

  // Annule toute requête en vol lorsque le composant appelant est démonté.
  onScopeDispose(() => {
    annulerRequeteEnCours()
  })

  return {
    dateISO,
    donnees,
    chargement,
    erreur,
    estVide,
    changerDate,
    naviguerJours,
    allerAujourdhui,
    reessayer
  }
}
