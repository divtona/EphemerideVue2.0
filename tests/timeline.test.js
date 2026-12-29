import { describe, it, expect } from 'vitest'
import {
  sortEventsChronologically,
  getCardWindowIndices,
  getCardVisibility,
  CARD_NEAR_HIDE,
  CARD_NEAR_FULL,
  CARD_FAR_HIDE
} from '../src/utils/timeline.js'

describe('timeline.js — chronologie complète', () => {
  it('trie tous les événements sans troncature ni mutation de la source', () => {
    const source = [
      { id: 'c', year: 2001 },
      { id: 'a', year: 1755 },
      { id: 'b', year: 1848 }
    ]
    const sorted = sortEventsChronologically(source)

    expect(sorted).not.toBe(source)
    expect(source.map(item => item.id)).toEqual(['c', 'a', 'b'])
    expect(sorted.map(item => item.year)).toEqual([1755, 1848, 2001])
    expect(sorted).toHaveLength(source.length)
    expect(sorted.at(-1).year).toBe(2001)
  })

  it('conserve un grand volume et place le dernier événement en fin de liste', () => {
    const source = Array.from({ length: 1276 }, (_, i) => ({
      id: String(i),
      year: 1276 - i * 13 + 1000
    }))
    const sorted = sortEventsChronologically(source)
    const last = source.reduce((a, b) => (a.year > b.year ? a : b))

    expect(sorted).toHaveLength(1276)
    expect(sorted.at(-1).year).toBe(last.year)
  })
})

describe('timeline.js — fenêtre de cartes virtualisée', () => {
  it('borne la fenêtre au nombre de cartes du pool', () => {
    expect(getCardWindowIndices(1276, 600, 14)).toHaveLength(14)
    expect(getCardWindowIndices(5, 2, 14)).toEqual([0, 1, 2, 3, 4])
    expect(getCardWindowIndices(0, 0, 14)).toEqual([])
  })

  it('encadre l’index courant au début, au milieu et à la fin', () => {
    const first = getCardWindowIndices(1276, 0, 14)
    expect(first[0]).toBe(0)
    expect(first).toContain(0)

    const middle = getCardWindowIndices(1276, 600, 14)
    expect(middle).toContain(600)
    expect(middle).toContain(598)
    expect(middle).toContain(611)
    expect(Math.min(...middle)).toBe(598)

    const last = getCardWindowIndices(1276, 1275, 14)
    expect(last.at(-1)).toBe(1275)
    expect(last[0]).toBe(1262)
  })

  it('épingle la carte en focus sans dépasser la capacité ni perdre l’index courant', () => {
    const indices = getCardWindowIndices(1276, 600, 14, 900)

    expect(indices).toHaveLength(14)
    expect(new Set(indices).size).toBe(14)
    expect(indices).toContain(600)
    expect(indices).toContain(900)
  })
})

describe('timeline.js — visibilité devant la caméra', () => {
  it('masque la carte précédente trop proche et les cartes derrière la caméra', () => {
    // Profil low : caméra à 27, carte active à 0 → 27 devant ; précédente à 22 → 5 devant.
    expect(getCardVisibility(27, 0)).toMatchObject({ visible: true, opacity: 1 })
    expect(getCardVisibility(27, 22).visible).toBe(false)
    expect(getCardVisibility(27, 27).visible).toBe(false) // derrière la caméra
    expect(getCardVisibility(27, 50).visible).toBe(false)
  })

  it('applique un fondu progressif proche et lointain', () => {
    const nearStart = getCardVisibility(0, -CARD_NEAR_HIDE)
    const nearMid = getCardVisibility(0, -(CARD_NEAR_HIDE + CARD_NEAR_FULL) / 2)
    const nearFull = getCardVisibility(0, -CARD_NEAR_FULL)

    expect(nearStart.visible).toBe(false)
    expect(nearMid.opacity).toBeGreaterThan(0)
    expect(nearMid.opacity).toBeLessThan(1)
    expect(nearFull.opacity).toBe(1)

    const farHalf = getCardVisibility(0, -(CARD_FAR_HIDE + 100) / 2)
    expect(farHalf.visible).toBe(true)
    expect(farHalf.opacity).toBeCloseTo(0.5, 5)
    expect(getCardVisibility(0, -CARD_FAR_HIDE).visible).toBe(false)
  })

  it('exempte la carte en focus du masquage de proximité', () => {
    expect(getCardVisibility(27, 22).visible).toBe(false)
    expect(getCardVisibility(27, 22, true)).toEqual({
      visible: true,
      opacity: 1,
      proximityScale: 1
    })
  })
})
