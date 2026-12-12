import { describe, expect, it } from 'vitest'
import { BASE_INGREDIENTS, searchBase } from './base'

describe('база продуктов', () => {
  it('не меньше 260 позиций и без дублей', () => {
    expect(BASE_INGREDIENTS.length).toBeGreaterThanOrEqual(260)
    expect(new Set(BASE_INGREDIENTS.map((i) => i.name)).size).toBe(BASE_INGREDIENTS.length)
  })

  it('значения в разумных пределах', () => {
    for (const i of BASE_INGREDIENTS) {
      expect(i.kcal).toBeGreaterThanOrEqual(0)
      expect(i.kcal).toBeLessThan(900)
      for (const v of [i.protein, i.fat, i.carbs, i.fiber, i.salt, i.satFat]) expect(v).toBeGreaterThanOrEqual(0)
      expect(i.salt).toBeLessThan(100)
      expect(i.satFat).toBeLessThanOrEqual(i.fat + 0.1)
    }
  })

  it('ищет по началу названия', () => {
    expect(searchBase('кури')[0].name.startsWith('Куриная')).toBe(true)
    expect(searchBase('абракадабра')).toHaveLength(0)
  })
})
