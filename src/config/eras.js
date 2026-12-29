// Source unique de vérité pour les époques : seuils, ambiances et libellés.
// Les seuils sont alignés sur la logique historique du projet :
// Antiquité (< 500), Moyen Âge (500-1499), Renaissance (1500-1799), Époque moderne (>= 1800).

export const ERAS = [
  {
    id: 'ancient',
    minYear: -Infinity,
    maxYear: 500,
    label: 'Antiquité',
    clockLabel: 'MONDE ANTIQUE',
    period: "jusqu'à 500",
    color: '#6ea8ff',
    bgColor: '#050508',
    fogColor: '#050508',
    fogDensity: 0.0115,
    particleColor: '#7aa7ff',
    ambientLight: 2.0
  },
  {
    id: 'medieval',
    minYear: 500,
    maxYear: 1500,
    label: 'Moyen Âge',
    clockLabel: 'MOYEN ÂGE',
    period: '500 – 1499',
    color: '#2ee6c5',
    bgColor: '#0a0805',
    fogColor: '#0a0805',
    fogDensity: 0.0125,
    particleColor: '#37e6c9',
    ambientLight: 2.4
  },
  {
    id: 'renaissance',
    minYear: 1500,
    maxYear: 1800,
    label: 'Renaissance',
    clockLabel: 'RENAISSANCE',
    period: '1500 – 1799',
    color: '#f7d358',
    bgColor: '#080a08',
    fogColor: '#080a08',
    fogDensity: 0.011,
    particleColor: '#ffd166',
    ambientLight: 2.8
  },
  {
    id: 'modern',
    minYear: 1800,
    maxYear: Infinity,
    label: 'Époque moderne',
    clockLabel: 'ÉPOQUE MODERNE',
    period: 'depuis 1800',
    color: '#ff6b6b',
    bgColor: '#020408',
    fogColor: '#020408',
    fogDensity: 0.009,
    particleColor: '#66a3ff',
    ambientLight: 2.5
  }
]

export function getEraForYear(year) {
  const y = Number(year)
  if (!Number.isFinite(y)) return ERAS[0]
  return ERAS.find(era => y >= era.minYear && y < era.maxYear) || ERAS[ERAS.length - 1]
}

export function getEraById(id) {
  return ERAS.find(era => era.id === id) || ERAS[0]
}
