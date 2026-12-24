export type Macros = {
  kcal: number
  /** undefined = нет данных, в отличие от честного нуля */
  protein?: number
  fat?: number
  carbs?: number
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
  created: number
  updated: number
  /** черновик на экране 2, ещё не рецепт */
  draft?: boolean
}

const round = (n: number, d: number) => {
  const f = 10 ** d
  return Math.round(n * f) / f
}

const mul = (x: number | undefined, k: number) => (x === undefined ? undefined : (x * k) / 100)

/** КБЖУ порции ингредиента: значение на 100 г × граммы */
export const scale = (per100: Macros, grams: number): Macros => ({
  kcal: (per100.kcal * grams) / 100,
  protein: mul(per100.protein, grams),
  fat: mul(per100.fat, grams),
  carbs: mul(per100.carbs, grams),
  fiber: mul(per100.fiber, grams),
  salt: mul(per100.salt, grams),
  satFat: mul(per100.satFat, grams),
})

const opt = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0))

const add = (a: Macros, b: Macros): Macros => ({
  kcal: a.kcal + b.kcal,
  protein: opt(a.protein, b.protein),
  fat: opt(a.fat, b.fat),
  carbs: opt(a.carbs, b.carbs),
  fiber: opt(a.fiber, b.fiber),
  salt: opt(a.salt, b.salt),
  satFat: opt(a.satFat, b.satFat),
})

/** Сумма КБЖУ по составу блюда */
export function dishTotals(items: DishItem[], byId: Map<string, Ingredient>): Macros {
  return items.reduce<Macros>((acc, it) => {
    const ing = byId.get(it.ingredientId)
    if (!ing) return acc
    return add(acc, scale(ing, it.grams))
  }, { kcal: 0 })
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
  const m = (x: number | undefined) => (x === undefined ? undefined : x * k)
  return roundAll({
    kcal: total.kcal * k,
    protein: m(total.protein),
    fat: m(total.fat),
    carbs: m(total.carbs),
    fiber: m(total.fiber),
    salt: m(total.salt),
    satFat: m(total.satFat),
  })
}

/** КБЖУ на одну порцию */
export function perPortion(total: Macros, portions: number): Macros | null {
  if (!portions || portions <= 0) return null
  return roundAll(scale(total, 100 / portions))
}

export function roundAll(m: Macros): Macros {
  const roundOpt = (x: number | undefined, d: number) => (x === undefined ? undefined : round(x, d))
  return {
    kcal: round(m.kcal, 1),
    protein: roundOpt(m.protein, 1),
    fat: roundOpt(m.fat, 1),
    carbs: roundOpt(m.carbs, 1),
    fiber: roundOpt(m.fiber, 1),
    salt: roundOpt(m.salt, 2),
    satFat: roundOpt(m.satFat, 1),
  }
}

/** Ввод числа с запятой — принимаем и точку, и запятую; пустое → NaN */
export const parseNum = (v: string): number => {
  const s = String(v).replace(',', '.').trim()
  return s === '' ? NaN : Number(s) // Number('') === 0, а пустое поле не должно становиться нулём
}

/** Число для поля ввода: 12.5 → "12,5" */
export const numText = (n: number | undefined) =>
  n === undefined ? '' : String(n).replace('.', ',')
