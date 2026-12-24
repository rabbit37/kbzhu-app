import type { Ingredient } from './calc'

const FIELDS = 'code,product_name,product_name_ru,brands,nutriments,serving_quantity'

type OffProduct = {
  code?: string
  product_name?: string
  product_name_ru?: string
  brands?: string | string[]
  nutriments?: Record<string, number | string | undefined>
  serving_quantity?: number | string
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

/** OFF отдаёт значения на 100 г в *_100g, а *_serving — на порцию.
 *  Порцию переводим в 100 г только при положительном serving_quantity (граммы):
 *  без него *_serving не per-100g и брать их нельзя. */
function toIngredient(p: OffProduct): Ingredient | null {
  const n = p.nutriments ?? {}
  const sq = num(p.serving_quantity)
  const per100OfServing = (v: number | undefined) =>
    v === undefined || sq === undefined || sq <= 0 ? undefined : (v * 100) / sq
  const kj = num(n['energy-kj_100g']) ?? per100OfServing(num(n['energy-kj_serving']))
  const kcal =
    num(n['energy-kcal_100g']) ??
    per100OfServing(num(n['energy-kcal_serving'])) ??
    (kj !== undefined ? kj / 4.184 : undefined)
  if (kcal === undefined) return null
  const name = (p.product_name_ru || p.product_name || '').trim()
  if (!name) return null
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0]
  // OFF-бренды хранятся как тег («xx:вкусвилл»); сырые теги не показываем
  const clean = brand?.replace(/^([a-z]{2}):/i, '').trim() ?? ''
  const cleanBrand = clean && !/^xx:/i.test(clean) ? clean : ''
  return {
    id: 'off:' + (p.code || Math.random().toString(36).slice(2)),
    name,
    brand: cleanBrand || undefined,
    barcode: p.code || undefined,
    source: 'off',
    unverified: true, // краудсорсинг: пользователь обязан подтвердить
    kcal,
    protein: num(n.proteins_100g) ?? per100OfServing(num(n.proteins_serving)),
    fat: num(n.fat_100g) ?? per100OfServing(num(n.fat_serving)),
    carbs: num(n.carbohydrates_100g) ?? per100OfServing(num(n.carbohydrates_serving)),
    fiber: num(n.fiber_100g),
    salt: num(n.salt_100g),
    satFat: num(n['saturated-fat_100g']),
    created: Date.now(),
  }
}

const TIMEOUT = 8000

async function getJson(url: string, signal?: AbortSignal): Promise<any> {
  if (signal?.aborted) return null
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (signal?.aborted) return null
    if (!r.ok) throw new Error(`OFF HTTP ${r.status}`)
    const data = await r.json()
    return signal?.aborted ? null : data
  } catch (e) {
    if (signal?.aborted) return null
    throw e
  } finally {
    clearTimeout(t)
    signal?.removeEventListener('abort', onAbort)
  }
}

/**
 * Новый поисковый API. Старый cgi/search.pl отдаёт 503 с 2025 года.
 * Несколько вариантов — пользователь выбирает сам: у разных производителей
 * (и в сыром/готовом виде) КБЖУ разное, поэтому дедуп только по коду, а не по имени.
 */
export async function searchOff(q: string, signal?: AbortSignal): Promise<Ingredient[]> {
  if (!q.trim() || signal?.aborted) return []
  const url =
    'https://search.openfoodfacts.org/search' +
    `?q=${encodeURIComponent(q.trim())}&page_size=40&fields=${FIELDS}`
  const data = await getJson(url, signal)
  if (signal?.aborted) return []
  const hits: OffProduct[] = data?.hits ?? []
  return hits
    .map((p) => toIngredient(p))
    .filter((x): x is Ingredient => !!x)
    // пустые карточки (0 ккал и все макросы 0) — мусор краудсорсинга
    .filter((x) => !(x.kcal === 0 && (x.protein ?? 0) === 0 && (x.fat ?? 0) === 0 && (x.carbs ?? 0) === 0))
    // брендовые варианты оставляем все (разное КБЖУ), но одинаковые
    // строки без бренда — оставляем только первую
    .filter((x, i, all) => {
      if (x.brand) return true
      return all.findIndex((y) => !y.brand && y.name.toLowerCase() === x.name.toLowerCase()) === i
    })
}

/** По штрихкоду. Основной путь — v2/product, затем поисковый API по коду:
 *  у части товаров карточка не отдаётся напрямую, но находится в индексе. */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<Ingredient[]> {
  if (signal?.aborted) return []
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`
  try {
    const data = await getJson(url, signal)
    if (signal?.aborted) return []
    const p: OffProduct | undefined = data?.product
    if (p) {
      const found = toIngredient({ ...p, code: p.code ?? code })
      if (found) return [found]
    }
  } catch {
    if (signal?.aborted) return []
    // карточка не отдалась напрямую — пробуем поиск по коду ниже
  }
  const hits = await getJson(
    `https://search.openfoodfacts.org/search?q=${encodeURIComponent(code)}&page_size=5&fields=${FIELDS}`,
    signal,
  )
  if (signal?.aborted) return []
  const list: OffProduct[] = hits?.hits ?? []
  return list
    .filter((h) => h.code === code)
    .map((h) => toIngredient(h))
    .filter((x): x is Ingredient => !!x)
}
