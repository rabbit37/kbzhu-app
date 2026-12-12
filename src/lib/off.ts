import type { Ingredient } from './calc'

const FIELDS = 'code,product_name,product_name_ru,brands,nutriments'

type OffProduct = {
  code?: string
  product_name?: string
  product_name_ru?: string
  brands?: string
  nutriments?: Record<string, number | string | undefined>
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

/** OFF отдаёт значения на 100 г в *_100g, иногда только в _serving */
function toIngredient(p: OffProduct, kind: 'search' | 'barcode'): Ingredient | null {
  const n = p.nutriments ?? {}
  const kcal = num(n['energy-kcal_100g']) ?? num(n['energy-kcal_serving'])
  if (kcal === undefined) return null
  const name = (p.product_name_ru || p.product_name || '').trim()
  if (!name) return null
  return {
    id: 'off:' + (p.code || Math.random().toString(36).slice(2)),
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code || undefined,
    source: 'off',
    unverified: true, // краудсорсинг: пользователь обязан подтвердить
    kcal,
    protein: num(n.proteins_100g) ?? num(n.proteins_serving) ?? 0,
    fat: num(n.fat_100g) ?? num(n.fat_serving) ?? 0,
    carbs: num(n.carbohydrates_100g) ?? num(n.carbohydrates_serving) ?? 0,
    fiber: num(n.fiber_100g),
    salt: num(n.salt_100g),
    satFat: num(n['saturated-fat_100g']),
    created: Date.now(),
    ...(kind === 'barcode' ? {} : {}),
  }
}

const TIMEOUT = 7000

async function getJson(url: string) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT)
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

/** Несколько вариантов по названию — пользователь выбирает сам */
export async function searchOff(q: string, signal?: AbortSignal): Promise<Ingredient[]> {
  if (!q.trim()) return []
  void signal
  const url =
    'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1' +
    `&page_size=12&fields=${FIELDS}&search_terms=${encodeURIComponent(q.trim())}`
  const data = await getJson(url)
  const products: OffProduct[] = data?.products ?? []
  return products.map((p) => toIngredient(p, 'search')).filter((x): x is Ingredient => !!x)
}

/** По штрихкоду — тоже может быть несколько записей, поэтому массив */
export async function lookupBarcode(code: string): Promise<Ingredient[]> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`
  const data = await getJson(url)
  const p: OffProduct | undefined = data?.product
  if (!p) return []
  const one = toIngredient({ ...p, code: p.code ?? code }, 'barcode')
  return one ? [one] : []
}

export const offLink = (code?: string) =>
  code ? `https://world.openfoodfacts.org/product/${code}` : 'https://world.openfoodfacts.org'
