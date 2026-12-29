import { describe, it, expect } from 'vitest'
import { createItemId, slugify, hashString } from '../src/utils/itemId.js'
import { ERAS, getEraForYear, getEraById } from '../src/config/eras.js'

describe('itemId.js — identifiants stables', () => {
  const item = {
    year: 1969,
    text: 'Les premiers pas sur la Lune.',
    pages: [{ title: 'Apollo 11' }]
  }

  it('génère un identifiant déterministe', () => {
    expect(createItemId(item, 'events')).toBe(createItemId(item, 'events'))
    expect(createItemId(item, 'events')).toContain('events-1969-apollo-11-')
  })

  it('change selon le type et l’année', () => {
    expect(createItemId(item, 'events')).not.toBe(createItemId(item, 'births'))
    expect(createItemId({ ...item, year: 1970 }, 'events')).not.toBe(createItemId(item, 'events'))
  })

  it('normalise les accents et caractères spéciaux', () => {
    expect(slugify('Révolution française !')).toBe('revolution-francaise')
    expect(hashString('abc')).toBe(hashString('abc'))
    expect(hashString('abc')).not.toBe(hashString('abd'))
  })
})

describe('eras.js — seuils et libellés français', () => {
  it('respecte les bornes [minYear, maxYear)', () => {
    expect(getEraForYear(-100).id).toBe('ancient')
    expect(getEraForYear(499).id).toBe('ancient')
    expect(getEraForYear(500).id).toBe('medieval')
    expect(getEraForYear(1499).id).toBe('medieval')
    expect(getEraForYear(1500).id).toBe('renaissance')
    expect(getEraForYear(1799).id).toBe('renaissance')
    expect(getEraForYear(1800).id).toBe('modern')
    expect(getEraForYear(2026).id).toBe('modern')
  })

  it('fournit des libellés françaises et des ambiances', () => {
    expect(ERAS.map(e => e.label)).toEqual(['Antiquité', 'Moyen Âge', 'Renaissance', 'Époque moderne'])
    expect(getEraById('medieval').clockLabel).toBe('MOYEN ÂGE')
    ERAS.forEach((era) => {
      expect(era.bgColor).toMatch(/^#[0-9a-f]{6}$/i)
      expect(era.fogDensity).toBeGreaterThan(0)
      expect(era.period.length).toBeGreaterThan(0)
    })
  })

  it('retombe sur l’Antiquité pour une année invalide', () => {
    expect(getEraForYear('beaucoup').id).toBe('ancient')
    expect(getEraById('inconnu').id).toBe('ancient')
  })
})
