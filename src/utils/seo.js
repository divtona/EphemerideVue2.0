/**
 * SEO utility to dynamically update document title, meta tags, and structured data (JSON-LD).
 */

const SITE_URL = 'https://ephemeridevue.onrender.com'

const MONTH_NAMES = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
]

export function formatFrenchDate(isoString) {
  if (!isoString) return ''
  const [yyyy, mm, dd] = isoString.split('-').map(Number)
  if (!yyyy || !mm || !dd) return isoString
  const monthName = MONTH_NAMES[mm - 1] || ''
  return `${dd} ${monthName} ${yyyy}`
}

function setMeta(selector, content) {
  const el = document.querySelector(selector)
  if (el) el.setAttribute('content', content)
}

export function updateMetaTags({ dateISO, eventsCount = 0, birthsCount = 0, deathsCount = 0, sampleEvents = [], loaded = true }) {
  const formattedDate = formatFrenchDate(dateISO)
  const title = formattedDate
    ? `Éphéméride du ${formattedDate} — L'histoire au quotidien`
    : `Éphéméride — L'histoire au quotidien`

  const hasCounts = loaded && (eventsCount > 0 || birthsCount > 0 || deathsCount > 0)
  const description = formattedDate
    ? hasCounts
      ? `Découvrez les ${eventsCount} événements historiques, ${birthsCount} naissances et ${deathsCount} décès survenus le ${formattedDate} dans l'histoire de l'humanité.`
      : `Découvrez les événements historiques, les naissances et les décès survenus le ${formattedDate} dans l'histoire de l'humanité.`
    : `Découvrez chaque jour les événements historiques majeurs, les naissances et les décès qui ont façonné l'histoire.`

  const pageUrl = dateISO ? `${SITE_URL}/?date=${dateISO}` : `${SITE_URL}/`

  // Update Document Title
  document.title = title

  // Update Meta Description
  setMeta('meta[name="description"]', description)

  // Update canonical link
  const canonical = document.querySelector('link[rel="canonical"]')
  if (canonical) canonical.setAttribute('href', pageUrl)

  // Update Open Graph tags
  setMeta('meta[property="og:title"]', title)
  setMeta('meta[property="og:description"]', description)
  setMeta('meta[property="og:url"]', pageUrl)

  // Update Twitter tags (name="twitter:*")
  setMeta('meta[name="twitter:title"]', title)
  setMeta('meta[name="twitter:description"]', description)
  setMeta('meta[name="twitter:url"]', pageUrl)

  // Update JSON-LD Structured Data
  let jsonLdScript = document.querySelector('#json-ld-event')
  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script')
    jsonLdScript.id = 'json-ld-event'
    jsonLdScript.type = 'application/ld+json'
    document.head.appendChild(jsonLdScript)
  }

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'name': title,
    'description': description,
    'url': pageUrl,
    'inLanguage': 'fr-FR',
    'mainEntity': {
      '@type': 'ItemList',
      'itemListElement': sampleEvents.slice(0, 5).map((ev, index) => ({
        '@type': 'ListItem',
        'position': index + 1,
        'name': ev.text || ev.year || 'Événement historique',
        'description': `Année ${ev.year}: ${ev.text}`
      }))
    }
  }

  jsonLdScript.textContent = JSON.stringify(structuredData, null, 2)
}
