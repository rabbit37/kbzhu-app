import { describe, it, expect } from 'vitest'
import {
  scale, dishTotals, cookedWeight, dishWeight, yieldFactor, per100, perPortion,
  parseNum, isValidNum, type Ingredient, type Dish,
} from './calc'

const ing = (id: string, kcal: number, p: number, f: number, c: number): Ingredient => ({
  id, name: id, source: 'base', kcal, protein: p, fat: f, carbs: c, created: 0,
})

const byId = new Map([
  ['potato', ing('potato', 77, 2, 0.1, 17)],
  ['chicken', ing('chicken', 165, 31, 3.6, 0)],
])
const dish: Dish = {
  id: 'd', name: 'x', items: [], portions: 1, rating: 0, notes: '', created: 0, updated: 0,
}

describe('scale', () => {
  it('пересчитывает на граммы', () => {
    expect(scale({ kcal: 100, protein: 10, fat: 5, carbs: 20 }, 250)).toEqual({
      kcal: 250, protein: 25, fat: 12.5, carbs: 50, fiber: undefined, salt: undefined, satFat: undefined,
    })
  })
  it('ноль граммов — нули', () => {
    expect(scale({ kcal: 100, protein: 10, fat: 5, carbs: 20 }, 0).kcal).toBe(0)
  })
})

describe('dishTotals', () => {
  it('суммирует состав', () => {
    const t = dishTotals(
      [{ ingredientId: 'potato', grams: 400 }, { ingredientId: 'chicken', grams: 200 }],
      byId,
    )
    expect(t.kcal).toBeCloseTo(77 * 4 + 165 * 2, 6)
    expect(t.protein).toBeCloseTo(2 * 4 + 31 * 2, 6)
  })
  it('игнорирует удалённый ингредиент', () => {
    expect(dishTotals([{ ingredientId: 'ghost', grams: 100 }], byId).kcal).toBe(0)
  })
  it('пустой состав — нули', () => {
    expect(dishTotals([], byId)).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 })
  })
})

describe('вес и уварка', () => {
  const items = [
    { ingredientId: 'potato', grams: 400, cookedGrams: 340 },
    { ingredientId: 'chicken', grams: 200 },
  ]
  it('без cookedGrams вес равен сырому', () => {
    expect(cookedWeight(items.slice(1))).toBe(200)
  })
  it('учитывает cookedGrams', () => {
    expect(cookedWeight(items)).toBe(540)
  })
  it('коэффициент уварки — проценты', () => {
    expect(yieldFactor(items)).toBe(90)
  })
  it('нет изменений веса — коэффициента нет', () => {
    expect(yieldFactor(items.slice(1))).toBeNull()
  })
  it('ручной оверрайд важнее расчёта', () => {
    expect(dishWeight({ ...dish, weightOverride: 500 }, items)).toBe(500)
    expect(dishWeight({ ...dish, weightOverride: 0 }, items)).toBe(540)
  })
})

describe('per100 / perPortion', () => {
  const total = { kcal: 1000, protein: 40, fat: 30, carbs: 100 }
  it('на 100 г', () => {
    expect(per100(total, 500)).toEqual({
      kcal: 200, protein: 8, fat: 6, carbs: 20, fiber: undefined, salt: undefined, satFat: undefined,
    })
  })
  it('вес 0 — null, не Infinity', () => {
    expect(per100(total, 0)).toBeNull()
  })
  it('порции', () => {
    expect(perPortion(total, 4)?.kcal).toBe(250)
  })
  it('порций 0 — null', () => {
    expect(perPortion(total, 0)).toBeNull()
  })
})

describe('ввод чисел', () => {
  it('запятая и точка', () => {
    expect(parseNum('12,5')).toBe(12.5)
    expect(parseNum(' 12.5 ')).toBe(12.5)
  })
  it('пусто → NaN, не 0', () => {
    expect(Number.isNaN(parseNum(''))).toBe(true)
  })
  it('отрицательное невалидно', () => {
    expect(isValidNum(-1)).toBe(false)
    expect(isValidNum(0)).toBe(true)
  })
})
