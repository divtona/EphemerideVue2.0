// Utilitaires purs de la chronologie 3D : tri complet, fenêtre de cartes
// virtualisée et règles de visibilité devant la caméra.

// Zone de proximité : une carte qui passe à moins de CARD_NEAR_HIDE unités
// devant la caméra est masquée ; le fondu est complet à CARD_NEAR_FULL.
export const CARD_NEAR_HIDE = 10
export const CARD_NEAR_FULL = 14
export const CARD_FAR_START = 100
export const CARD_FAR_HIDE = 150

const clamp01 = (value) => Math.max(0, Math.min(1, value))
const smoothstep = (value) => {
  const x = clamp01(value)
  return x * x * (3 - 2 * x)
}

/** Trie sans muter la source et sans troncature : le dernier événement reste inclus. */
export function sortEventsChronologically(events) {
  const items = [...(events || [])]
  items.sort((a, b) => Number(a.year) - Number(b.year))
  return items
}

/**
 * Index des cartes à instancier autour de l'index courant.
 * La fenêtre est glissante et de taille bornée par `poolSize`.
 * `pinnedIndex` (carte en focus) est toujours conservé, quitte à retirer
 * temporairement la carte la plus éloignée de l'index courant.
 */
export function getCardWindowIndices(total, currentIndex, poolSize, pinnedIndex = null) {
  const count = Math.floor(Number(total) || 0)
  const capacity = Math.floor(Number(poolSize) || 0)
  if (count <= 0 || capacity <= 0) return []

  const size = Math.min(count, capacity)
  const center = Math.max(0, Math.min(count - 1, Math.floor(Number(currentIndex) || 0)))
  const behind = Math.min(2, size - 1)
  let start = Math.max(0, center - behind)
  if (start + size > count) start = Math.max(0, count - size)

  const indices = Array.from({ length: size }, (_, i) => start + i)

  const pin = pinnedIndex === null || pinnedIndex === undefined ? null : Number(pinnedIndex)
  if (Number.isInteger(pin) && pin !== null && pin >= 0 && pin < count && !indices.includes(pin)) {
    let dropAt = -1
    let farthest = -1
    for (let i = 0; i < indices.length; i++) {
      if (indices[i] === center) continue
      const distance = Math.abs(indices[i] - center)
      if (distance > farthest) {
        farthest = distance
        dropAt = i
      }
    }
    if (dropAt !== -1) indices[dropAt] = pin
  }

  return indices
}

/**
 * Visibilité d'une carte selon sa position par rapport à la caméra.
 * La caméra regarde vers les z décroissants : une carte devant elle a
 * `cameraZ > cardZ`. Les cartes derrière la caméra sont masquées.
 */
export function getCardVisibility(cameraZ, cardZ, isFocus = false) {
  if (isFocus) {
    return { visible: true, opacity: 1, proximityScale: 1 }
  }

  const forwardDistance = cameraZ - cardZ
  if (forwardDistance <= CARD_NEAR_HIDE || forwardDistance >= CARD_FAR_HIDE) {
    return { visible: false, opacity: 0, proximityScale: 1 }
  }

  const near = smoothstep((forwardDistance - CARD_NEAR_HIDE) / (CARD_NEAR_FULL - CARD_NEAR_HIDE))
  const far = clamp01((CARD_FAR_HIDE - forwardDistance) / (CARD_FAR_HIDE - CARD_FAR_START))
  const opacity = near * far
  const proximityScale = 1 + clamp01((50 - forwardDistance) / 50) * 0.15

  return {
    visible: opacity > 0.001,
    opacity,
    proximityScale: opacity > 0.001 ? proximityScale : 1
  }
}
