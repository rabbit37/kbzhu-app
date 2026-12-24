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
    expect(p.protein).toBeUndefined()
    expect(p.fat).toBeUndefined()
    expect(p.carbs).toBeUndefined()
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

describe('OFF: ошибки сети и HTTP не выдают себя за пустой результат', () => {
  it('searchOff отклоняет промис при HTTP 500', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })))
    await expect(searchOff('сыр')).rejects.toThrow('OFF HTTP 500')
  })

  it('searchOff отклоняет промис при сетевой ошибке', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(searchOff('сыр')).rejects.toThrow('Failed to fetch')
  })

  it('lookupBarcode после сбоя v2 пробует поиск по коду', async () => {
    const f = vi.fn(async (url: string) => {
      if (url.includes('api/v2/product')) return { ok: false, status: 500, json: async () => ({}) }
      return {
        ok: true,
        json: async () => ({
          hits: [{ code: '4600000000000', product_name: 'Кефир', nutriments: { 'energy-kcal_100g': 50 } }],
        }),
      }
    })
    vi.stubGlobal('fetch', f)
    const list = await lookupBarcode('4600000000000')
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Кефир')
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('lookupBarcode отклоняет промис, если не помог ни один путь', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(lookupBarcode('4600000000000')).rejects.toThrow('Failed to fetch')
  })
})
