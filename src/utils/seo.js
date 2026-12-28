/**
 * SEO utility to dynamically update document title, meta tags, and structured data (JSON-LD).
 */

const MONTH_NAMES = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];

export function formatFrenchDate(isoString) {
  if (!isoString) return '';
  const [yyyy, mm, dd] = isoString.split('-').map(Number);
  if (!yyyy || !mm || !dd) return isoString;
  const monthName = MONTH_NAMES[mm - 1] || '';
  return `${dd} ${monthName} ${yyyy}`;
}

export function updateMetaTags({ dateISO, eventsCount = 0, birthsCount = 0, deathsCount = 0, sampleEvents = [], loaded = true }) {
  const formattedDate = formatFrenchDate(dateISO);
  const title = formattedDate 
    ? `Éphéméride du ${formattedDate} — L'histoire au quotidien`
    : `Éphéméride — L'histoire au quotidien`;
  
  const hasCounts = loaded && (eventsCount > 0 || birthsCount > 0 || deathsCount > 0);
  const description = formattedDate
    ? hasCounts
      ? `Découvrez les ${eventsCount} événements historiques, ${birthsCount} naissances et ${deathsCount} décès survenus le ${formattedDate} dans l'histoire de l'humanité.`
      : `Découvrez les événements historiques, les naissances et les décès survenus le ${formattedDate} dans l'histoire de l'humanité.`
    : `Découvrez chaque jour les événements historiques majeurs, les naissances et les décès qui ont façonné l'histoire.`;

  // Update Document Title
  document.title = title;

  // Update Meta Description
  let metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', description);
  }

  // Update Open Graph tags
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', title);

  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', description);

  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl && dateISO) ogUrl.setAttribute('content', `https://ephemeridevue.onrender.com/?date=${dateISO}`);

  // Update Twitter tags
  const twTitle = document.querySelector('meta[property="twitter:title"]');
  if (twTitle) twTitle.setAttribute('content', title);

  const twDesc = document.querySelector('meta[property="twitter:description"]');
  if (twDesc) twDesc.setAttribute('content', description);

  // Update JSON-LD Structured Data
  let jsonLdScript = document.querySelector('#json-ld-event');
  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.id = 'json-ld-event';
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": title,
    "description": description,
    "url": `https://ephemeridevue.onrender.com/?date=${dateISO}`,
    "inLanguage": "fr-FR",
    "mainEntity": {
      "@type": "ItemList",
      "itemListElement": sampleEvents.slice(0, 5).map((ev, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "name": ev.text || ev.year || 'Événement historique',
        "description": `Année ${ev.year}: ${ev.text}`
      }))
    }
  };

  jsonLdScript.textContent = JSON.stringify(structuredData, null, 2);
}
