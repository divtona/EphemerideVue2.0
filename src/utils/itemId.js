// Identifiants stables et déterministes pour les événements et favoris.

export function slugify(input) {
  const str = String(input ?? '')
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export function hashString(input) {
  const str = String(input ?? '')
  let hash = 5381
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0
  }
  return hash.toString(36)
}

/**
 * @param {{ id?: string, year?: number|string, text?: string, pages?: Array<{ title?: string }> }} item
 * @param {string} type
 */
export function createItemId(item, type = 'events') {
  const year = item?.year ?? 'nd'
  const title = item?.pages?.[0]?.title || item?.text || ''
  const slug = slugify(title) || 'evenement'
  const hash = hashString(`${item?.text ?? ''}|${title}`)
  return `${type}-${year}-${slug}-${hash}`
}
