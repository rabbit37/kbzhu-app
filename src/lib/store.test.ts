import { describe, expect, it } from 'vitest'
import { isSavedState, loadSaved, removeDishState, restoreDishState, restoreState, undoAddItemState, writeRecovered } from './store'
import { BASE_INGREDIENTS } from './base'
import type { Dish } from './calc'

const base = BASE_INGREDIENTS[0]
const dish = (items: Dish['items'], id = 'd1'): Dish => ({
  id, name: 'Блюдо', items, portions: 1, rating: 0, notes: '', created: 1, updated: 1,
})
const saved = (over: Record<string, unknown> = {}) => ({
  ingredients: [{ ...base }],
  dishes: [dish([])],
  recipes: [],
  settings: { light: 'noon', dark: 'noon', scheme: 'auto', font: 'inter' },
  ...over,
})
const asSaved = (v: unknown) => {
  if (!isSavedState(v)) throw new Error('ожидалось валидное сохранение')
  return restoreState(v)
}

describe('проверка сохранения', () => {
  it('принимает целое сохранение', () => {
    expect(isSavedState(saved())).toBe(true)
  })

  it('отклоняет битое и неполное', () => {
    expect(isSavedState(null)).toBe(false)
    expect(isSavedState([])).toBe(false)
    expect(isSavedState('oops')).toBe(false)
    expect(isSavedState({ ingredients: [], dishes: [], recipes: [], settings: {} })).toBe(true)
    expect(isSavedState({ ingredients: [], dishes: [] })).toBe(false)
    expect(isSavedState(saved({ ingredients: 'oops' }))).toBe(false)
    expect(isSavedState(saved({ ingredients: [{ ...base, kcal: 'x' }] }))).toBe(false)
    expect(isSavedState(saved({ dishes: [{ ...dish([]), items: [{ ingredientId: 'a' }] }] }))).toBe(false)
    expect(isSavedState(saved({ dishes: 'oops' }))).toBe(false)
    expect(isSavedState(saved({ favorites: [1] }))).toBe(false)
    expect(isSavedState(saved({ settings: 'oops' }))).toBe(false)
  })
})

describe('restoreState: ссылки после схлопывания дублей базы', () => {
  it('перенаправляет ссылки на оставшийся дубль и суммирует граммы', () => {
    const st = asSaved(
      saved({
        ingredients: [
          { ...base, id: 'base:old', created: 0 },
          { ...base, id: 'dup-1', created: 5, kcal: 100 },
          { ...base, id: 'dup-2', created: 9, kcal: 120 },
        ],
        dishes: [
          dish([
            { ingredientId: 'base:old', grams: 100 },
            { ingredientId: 'dup-1', grams: 50 },
            { ingredientId: 'dup-2', grams: 20, cookedGrams: 18 },
          ]),
        ],
        recipes: [{ ...dish([{ ingredientId: 'base:old', grams: 10 }], 'r1'), draft: false }],
      }),
    )
    expect(st.ingredients.some((i) => i.id === 'dup-1' || i.id === 'base:old')).toBe(false)
    expect(st.ingredients.find((i) => i.id === 'dup-2')?.kcal).toBe(120)
    expect(st.dishes[0].items).toEqual([{ ingredientId: 'dup-2', grams: 170, cookedGrams: 168 }])
    expect(st.recipes[0].items).toEqual([{ ingredientId: 'dup-2', grams: 10 }])
  })

  it('старый id без правок ведёт на свежий базовый продукт', () => {
    const st = asSaved(
      saved({
        ingredients: [{ ...base, id: 'base:broken', created: 0 }],
        dishes: [dish([{ ingredientId: 'base:broken', grams: 30 }])],
        recipes: [{ ...dish([{ ingredientId: 'base:broken', grams: 15 }], 'r1'), draft: false }],
        settings: { theme: 'rose', scheme: 'dark' },
      }),
    )
    expect(st.ingredients.some((i) => i.id === base.id)).toBe(true)
    expect(st.dishes[0].items).toEqual([{ ingredientId: base.id, grams: 30 }])
    expect(st.recipes[0].items).toEqual([{ ingredientId: base.id, grams: 15 }])
    expect(st.settings).toEqual({ light: 'rose', dark: 'rose', scheme: 'dark', font: 'inter' })
  })

  it('сохраняет переименованный базовый продукт на исходном id', () => {
    const renamed = { ...base, name: `${base.name} (мой вариант)`, created: 9 }
    const st = asSaved({
      ingredients: [renamed],
      dishes: [dish([{ ingredientId: base.id, grams: 40 }])],
      recipes: [],
      settings: { light: 'noon', dark: 'noon', scheme: 'auto', font: 'inter' },
    })

    expect(st.ingredients.filter((i) => i.id === base.id)).toHaveLength(1)
    expect(st.ingredients.find((i) => i.id === base.id)?.name).toBe(renamed.name)
    expect(st.dishes[0].items[0].ingredientId).toBe(base.id)
  })
})

describe('undo удаления блюда', () => {
  it('удаляет созданный при последнем удалении пустой черновик при восстановлении', () => {
    const original = asSaved(saved({ activeDishId: 'd1' }))
    const fallback = { ...dish([], 'draft'), name: 'Новое блюдо', draft: true }
    const removed = removeDishState(original, 'd1', fallback)
    expect(removed.dishes).toEqual([fallback])
    expect(restoreDishState(removed, original.dishes[0], fallback.id, original.activeDishId)).toEqual(original)
  })

  it('не удаляет черновик, если пользователь успел его изменить до undo', () => {
    const original = asSaved(saved({ activeDishId: 'd1' }))
    const fallback = { ...dish([], 'draft'), name: 'Новое блюдо', draft: true }
    const removed = removeDishState(original, 'd1', fallback)
    const editedFallback = { ...fallback, updated: fallback.updated + 1 }
    const edited = { ...removed, dishes: [editedFallback] }

    const restored = restoreDishState(edited, original.dishes[0], fallback.id, original.activeDishId)
    expect(restored.dishes).toEqual([editedFallback, original.dishes[0]])
  })
})

describe('undo добавления в блюдо', () => {
  it('вычитает только добавленные граммы из текущего состава', () => {
    const st = asSaved(saved({
      dishes: [dish([
        { ingredientId: base.id, grams: 150 },
        { ingredientId: 'other', grams: 10 },
      ])],
    }))
    const next = undoAddItemState(st, 'd1', base.id, 50)
    expect(next.dishes[0].items).toEqual([
      { ingredientId: base.id, grams: 100 },
      { ingredientId: 'other', grams: 10 },
    ])
  })

  it('убирает строку, если добавленные граммы покрывают её целиком', () => {
    const st = asSaved(saved({ dishes: [dish([{ ingredientId: base.id, grams: 50 }])] }))
    expect(undoAddItemState(st, 'd1', base.id, 50).dishes[0].items).toEqual([])
    expect(undoAddItemState(st, 'd1', base.id, 80).dishes[0].items).toEqual([])
  })

  it('не трогает чужие блюда', () => {
    const st = asSaved(saved({
      dishes: [dish([{ ingredientId: base.id, grams: 50 }], 'd1'), dish([{ ingredientId: base.id, grams: 50 }], 'd2')],
    }))
    const next = undoAddItemState(st, 'd1', base.id, 50)
    expect(next.dishes[1].items).toEqual([{ ingredientId: base.id, grams: 50 }])
  })
})

describe('loadSaved', () => {
  it('нет записи — ok с null', async () => {
    expect(await loadSaved(async () => undefined)).toEqual({ kind: 'ok', state: null })
  })

  it('валидная запись — ok с восстановленным состоянием', async () => {
    const r = await loadSaved(async () => saved())
    expect(r.kind).toBe('ok')
    if (r.kind === 'ok') expect(r.state?.ingredients).toHaveLength(BASE_INGREDIENTS.length)
  })

  it('битая запись — corrupt с исходными данными', async () => {
    expect(await loadSaved(async () => ({ oops: 1 }))).toEqual({ kind: 'corrupt', data: { oops: 1 } })
  })

  it('ошибка чтения — read', async () => {
    expect(await loadSaved(async () => { throw new Error('idb') })).toEqual({ kind: 'read' })
  })
})

describe('writeRecovered', () => {
  it('сначала пишет копию битых данных, потом основной ключ', async () => {
    const calls: [string, unknown][] = []
    const st = asSaved(saved())
    const res = await writeRecovered({
      issue: 'corrupt',
      corruptData: { broken: true },
      state: st,
      write: async (k, v) => { calls.push([k, v]) },
      now: 123,
      id: 'abc',
    })
    expect(res.recoveryKey).toBe('kbzhu.v2.recovery.123.abc')
    expect(calls).toEqual([
      ['kbzhu.v2.recovery.123.abc', { broken: true }],
      ['kbzhu.v2', st],
    ])
  })

  it('при ошибке копии основной ключ не трогает', async () => {
    const calls: string[] = []
    await expect(writeRecovered({
      issue: 'corrupt',
      corruptData: { broken: true },
      state: asSaved(saved()),
      write: async (k) => {
        calls.push(k)
        if (k !== 'kbzhu.v2') throw new Error('quota')
      },
    })).rejects.toThrow('quota')
    expect(calls).toHaveLength(1)
    expect(calls[0].startsWith('kbzhu.v2.recovery.')).toBe(true)
  })

  it('для read пишет только основной ключ', async () => {
    const calls: string[] = []
    const res = await writeRecovered({
      issue: 'read',
      corruptData: null,
      state: asSaved(saved()),
      write: async (k) => { calls.push(k) },
    })
    expect(res.recoveryKey).toBeUndefined()
    expect(calls).toEqual(['kbzhu.v2'])
  })
})
