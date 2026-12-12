export type Macros = {
  kcal: number
  protein: number
  fat: number
  carbs: number
  fiber?: number
  salt?: number
  satFat?: number
}

export type Source = 'base' | 'off' | 'manual'

export type Ingredient = Macros & {
  id: string
  name: string
  source: Source
  /** OFF/база — требует подтверждения пользователем */
  unverified?: boolean
  barcode?: string
  brand?: string
  created: number
}

export type DishItem = {
  ingredientId: string
  /** вес в граммах, как положили в блюдо */
  grams: number
  /** вес после готовки, если известен */
  cookedGrams?: number
}

export type Dish = {
  id: string
  name: string
  items: DishItem[]
  /** итоговый вес, правится вручную; если пусто — считается из items */
  weightOverride?: number
  portions: number
  rating: 0 | 1 | 2 | 3 | 4 | 5
  notes: string
  photo?: string
  created: number
  updated: number
  /** черновик на экране 2, ещё не рецепт */
  draft?: boolean
}

const round = (n: number, d: number) => {
  const f = 10 ** d
  return Math.round(n * f) / f
}

/** КБЖУ порции ингредиента: значение на 100 г × граммы */
export const scale = (per100: Macros, grams: number): Macros => ({
  kcal: (per100.kcal * grams) / 100,
  protein: (per100.protein * grams) / 100,
  fat: (per100.fat * grams) / 100,
  carbs: (per100.carbs * grams) / 100,
  fiber: per100.fiber === undefined ? undefined : (per100.fiber * grams) / 100,
  salt: per100.salt === undefined ? undefined : (per100.salt * grams) / 100,
  satFat: per100.satFat === undefined ? undefined : (per100.satFat * grams) / 100,
})

const add = (a: Macros, b: Macros): Macros => {
  const opt = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0))
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    fat: a.fat + b.fat,
    carbs: a.carbs + b.carbs,
    fiber: opt(a.fiber, b.fiber),
    salt: opt(a.salt, b.salt),
    satFat: opt(a.satFat, b.satFat),
  }
}

/** Сумма КБЖУ по составу блюда */
export function dishTotals(items: DishItem[], byId: Map<string, Ingredient>): Macros {
  return items.reduce<Macros>((acc, it) => {
    const ing = byId.get(it.ingredientId)
    if (!ing) return acc
    return add(acc, scale(ing, it.grams))
  }, { kcal: 0, protein: 0, fat: 0, carbs: 0 })
}

/** Сумма граммов «как положили» */
export const rawWeight = (items: DishItem[]) => items.reduce((s, it) => s + it.grams, 0)

/** Сумма граммов «после готовки», если указана, иначе как есть */
export const cookedWeight = (items: DishItem[]) =>
  items.reduce((s, it) => s + (it.cookedGrams ?? it.grams), 0)

/** Итоговый вес блюда: ручной оверрайд важнее расчётного */
export const dishWeight = (dish: Dish, items: DishItem[] = dish.items) =>
  dish.weightOverride != null && dish.weightOverride > 0 ? dish.weightOverride : cookedWeight(items)

/** Коэффициент уварки/ужарки: после / до */
export function yieldFactor(items: DishItem[]): number | null {
  const raw = rawWeight(items)
  const cooked = cookedWeight(items)
  if (!raw || raw === cooked) return null
  return round((cooked / raw) * 100, 1)
}

/** КБЖУ на 100 г итогового веса */
export function per100(total: Macros, weight: number): Macros | null {
  if (!weight || weight <= 0) return null
  const k = 100 / weight
  return roundAll({
    kcal: total.kcal * k,
    protein: total.protein * k,
    fat: total.fat * k,
    carbs: total.carbs * k,
    fiber: total.fiber === undefined ? undefined : total.fiber * k,
    salt: total.salt === undefined ? undefined : total.salt * k,
    satFat: total.satFat === undefined ? undefined : total.satFat * k,
  })
}

/** КБЖУ на одну порцию */
export function perPortion(total: Macros, portions: number): Macros | null {
  if (!portions || portions <= 0) return null
  return roundAll(scale(total, 100 / portions))
}

export function roundAll(m: Macros): Macros {
  return {
    kcal: round(m.kcal, 1),
    protein: round(m.protein, 1),
    fat: round(m.fat, 1),
    carbs: round(m.carbs, 1),
    fiber: m.fiber === undefined ? undefined : round(m.fiber, 1),
    salt: m.salt === undefined ? undefined : round(m.salt, 2),
    satFat: m.satFat === undefined ? undefined : round(m.satFat, 1),
  }
}

/** Ввод числа с запятой — принимаем и точку, и запятую; пустое → NaN */
export const parseNum = (v: string): number => {
  const s = String(v).replace(',', '.').trim()
  return s === '' ? NaN : Number(s) // Number('') === 0, а пустое поле не должно становиться нулём
}

export const isValidNum = (n: number) => Number.isFinite(n) && n >= 0

/** Число для поля ввода: 12.5 → "12,5" */
export const numText = (n: number | undefined) =>
  n === undefined ? '' : String(n).replace('.', ',')

/** Один знак после запятой, по-русски: 16.5 → "16,5" */
export const one = (n: number) => n.toFixed(1).replace('.', ',')
