import { ref, computed } from 'vue'
import { fetchOnThisDay } from '../services/wikipedia.js'

export function useEphemeride() {
  const dateISO = ref('')
  const donnees = ref({ events: [], births: [], deaths: [] })
  const chargement = ref(false)
  const erreur = ref(null)
  let abortController = null

  const parseISODate = (iso) => {
    const [yyyy, mm, dd] = iso.split('-').map(Number)
    return { yyyy, mm, dd }
  }

  const joursMois = (year, month) => new Date(year, month, 0).getDate()

  const changerDate = async (newISO) => {
    if (!newISO) return
    const { yyyy, mm, dd } = parseISODate(newISO)
    const maxDays = joursMois(yyyy || 2024, mm)

    if (dd < 1 || dd > maxDays) {
      erreur.value = "Date invalide pour ce mois."
      donnees.value = { events: [], births: [], deaths: [] }
      return
    }

    dateISO.value = newISO

    if (abortController) {
      abortController.abort()
    }
    abortController = new AbortController()

    chargement.value = true
    erreur.value = null

    try {
      const result = await fetchOnThisDay(mm, dd, abortController.signal)
      donnees.value = result
    } catch (e) {
      if (e.name !== 'AbortError') {
        erreur.value = "Impossible de charger les archives pour cette date. Vérifiez votre connexion."
        console.error(e)
      }
    } finally {
      chargement.value = false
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
