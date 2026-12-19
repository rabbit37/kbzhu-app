import { afterEach, describe, expect, it, vi } from 'vitest'
import { lookupBarcode, searchOff } from './off'

const hits = (list: unknown[]) => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ hits: list }) })))
}

afterEach(() => vi.unstubAllGlobals())

describe('OFF: *_serving — это порция, а не 100 г', () => {
  it('с положительным serving_quantity пересчитывает в 100 г', async () => {
    hits([{
      code: '1',
      product_name: 'Йогурт',
      serving_quantity: 30,
      nutriments: {
        'energy-kcal_serving': 120,
        proteins_serving: 6,
        fat_serving: 3,
        carbohydrates_serving: 9,
      },
    }])
    const [p] = await searchOff('йогурт')
    expect(p.kcal).toBeCloseTo(400, 6)
    expect(p.protein).toBeCloseTo(20, 6)
    expect(p.fat).toBeCloseTo(10, 6)
    expect(p.carbs).toBeCloseTo(30, 6)
  })

  it('без serving_quantity игнорирует *_serving у макросов', async () => {
    hits([{
      code: '2',
      product_name: 'Крекер',
      nutriments: {
        'energy-kj_100g': 418.4,
        proteins_serving: 20,
        fat_serving: 10,
        carbohydrates_serving: 30,
      },
    }])
    const [p] = await searchOff('крекер')
    expect(p.kcal).toBeCloseTo(100, 6)
    expect(p.protein).toBe(0)
    expect(p.fat).toBe(0)
    expect(p.carbs).toBe(0)
  })

  it('нулевой serving_quantity не даёт serving fallback', async () => {
    hits([{ code: '3', product_name: 'Сок', serving_quantity: 0, nutriments: { 'energy-kcal_serving': 50 } }])
    expect(await searchOff('сок')).toHaveLength(0)
  })
})

describe('OFF: отмена запросов', () => {
  const hangingFetch = () => vi.fn((_u: string, init?: RequestInit) => new Promise((_res, rej) => {
    init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))
  }))

  it('searchOff прекращает fetch по signal и возвращает пустой список', async () => {
    const f = hangingFetch()
    vi.stubGlobal('fetch', f)
    const ctrl = new AbortController()
    const p = searchOff('сыр', ctrl.signal)
    ctrl.abort()
    expect(await p).toEqual([])
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('searchOff с уже отменённым signal не ходит в сеть', async () => {
    const f = hangingFetch()
    vi.stubGlobal('fetch', f)
    const ctrl = new AbortController()
    ctrl.abort()
    expect(await searchOff('сыр', ctrl.signal)).toEqual([])
    expect(f).not.toHaveBeenCalled()
  })

  it('lookupBarcode не делает второй запрос после отмены', async () => {
    const f = hangingFetch()
    vi.stubGlobal('fetch', f)
    const ctrl = new AbortController()
    const p = lookupBarcode('4600000000000', ctrl.signal)
    ctrl.abort()
    expect(await p).toEqual([])
    expect(f).toHaveBeenCalledTimes(1)
  })
})
