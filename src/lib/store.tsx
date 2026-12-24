import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { get, set } from 'idb-keyval'
import { BASE_INGREDIENTS } from './base'
import type { Dish, Ingredient } from './calc'

const KEY = 'kbzhu.v2'

export type ThemeId =
  | 'noon'
  | 'rose'
  | 'teal'
  | 'peach'
  | 'lavender'
  | 'ocean'
  | 'forest'
  | 'sand'
  | 'graphite'
  | 'cocoa'
export type Scheme = 'auto' | 'light' | 'dark'
export type FontId =
  | 'inter'
  | 'manrope'
  | 'golos'
  | 'onest'
  | 'nunito'
  | 'rubik'
  | 'jost'
  | 'comfortaa'
  | 'lora'
  | 'serif'
/** светлая и тёмная темы выбираются отдельно — можно собрать «розовое вино + графит» */
export type Settings = { light: ThemeId; dark: ThemeId; scheme: Scheme; font: FontId }

export const DEFAULT_SETTINGS: Settings = {
  light: 'noon',
  dark: 'noon',
  scheme: 'auto',
  font: 'inter',
}

/** старое хранилище знало одну тему — разводим её на обе половины */
function migrate(raw: unknown): Settings {
  const s = (raw ?? {}) as Partial<Settings> & { theme?: ThemeId }
  return {
    light: s.light ?? s.theme ?? DEFAULT_SETTINGS.light,
    dark: s.dark ?? s.theme ?? DEFAULT_SETTINGS.dark,
    scheme: s.scheme ?? DEFAULT_SETTINGS.scheme,
    font: s.font ?? DEFAULT_SETTINGS.font,
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

function normalizeRecipes(recipes: Dish[]): Dish[] {
  const ids = new Set<string>()
  return recipes.map((recipe) => {
    if (!ids.has(recipe.id)) {
      ids.add(recipe.id)
      return recipe
    }
    const copy = { ...recipe, id: uid() }
    ids.add(copy.id)
    return copy
  })
}

/** черновик текущего блюда (экран 2), не рецепт */
export function newDraft(name = 'Новое блюдо'): Dish {
  const now = Date.now()
  return {
    id: uid(),
    name,
    items: [],
    portions: 1,
    weightOverride: undefined,
    rating: 0,
    notes: '',
    created: now,
    updated: now,
    draft: true,
  }
}

export type State = {
  ingredients: Ingredient[]
  dishes: Dish[]
  recipes: Dish[]
  activeDishId: string
  settings: Settings
  favorites: string[]
}

function freshState(): State {
  const d = newDraft()
  return {
    ingredients: BASE_INGREDIENTS.map((i) => ({ ...i })),
    dishes: [d],
    recipes: [],
    activeDishId: d.id,
    settings: DEFAULT_SETTINGS,
    favorites: [],
  }
}

type SavedState = {
  ingredients: Ingredient[]
  dishes: Dish[]
  recipes: Dish[]
  activeDishId?: string
  settings: unknown
  favorites?: string[]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isOptNum = (v: unknown) => v === undefined || isNum(v)

function isIngredient(v: unknown): v is Ingredient {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    (v.source === 'base' || v.source === 'off' || v.source === 'manual') &&
    isNum(v.created) &&
    isNum(v.kcal) &&
    [v.protein, v.fat, v.carbs, v.fiber, v.salt, v.satFat].every(isOptNum)
  )
}

function isDish(v: unknown): v is Dish {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.notes === 'string' &&
    isNum(v.portions) &&
    isNum(v.rating) &&
    isNum(v.created) &&
    isNum(v.updated) &&
    isOptNum(v.weightOverride) &&
    Array.isArray(v.items) &&
    v.items.every(
      (it) =>
        isObj(it) &&
        typeof it.ingredientId === 'string' &&
        isNum(it.grams) &&
        (it.cookedGrams === undefined || isNum(it.cookedGrams)),
    )
  )
}

/** минимальная форма сохранения: битый/неполный объект не должен ронять загрузку и запускать перезапись */
export function isSavedState(v: unknown): v is SavedState {
  if (!isObj(v) || !isObj(v.settings)) return false
  if (!Array.isArray(v.ingredients) || !v.ingredients.every(isIngredient)) return false
  if (!Array.isArray(v.dishes) || !v.dishes.every(isDish)) return false
  if (!Array.isArray(v.recipes) || !v.recipes.every(isDish)) return false
  if (v.activeDishId !== undefined && typeof v.activeDishId !== 'string') return false
  if (v.favorites !== undefined && (!Array.isArray(v.favorites) || !v.favorites.every((x) => typeof x === 'string')))
    return false
  return true
}

export function restoreState(saved: SavedState): State {
  // база могла расшириться: докидываем новые продукты, сохраняем правки и «мои»
  const mine = saved.ingredients.filter((i) => i.source !== 'base')
  // правленые базовые: дубли с одинаковым названием (старый баг с новым id) схлопываем
  const editedByName = new Map<string, Ingredient>()
  for (const i of saved.ingredients) {
    if (i.source !== 'base') continue
    const prev = editedByName.get(i.name)
    if (!prev || i.created > prev.created) editedByName.set(i.name, i)
  }
  const editedBase = [...editedByName.values()].filter((i) => i.created > 0)
  const editedNames = new Set(editedBase.map((i) => i.name))
  const editedIds = new Set(editedBase.map((i) => i.id))
  const ingredients = [
    ...BASE_INGREDIENTS.filter((b) => !editedNames.has(b.name) && !editedIds.has(b.id)).map((b) => ({ ...b })),
    ...editedBase,
    ...mine,
  ]

  // схлопнутые дубли могли остаться в составе блюд и рецептов — перенаправляем ссылки на живой id
  const live = new Set(ingredients.map((i) => i.id))
  const baseIdByName = new Map(ingredients.filter((i) => i.source === 'base').map((i) => [i.name, i.id]))
  const remap = new Map<string, string>()
  for (const i of saved.ingredients) {
    if (live.has(i.id)) continue
    const to = baseIdByName.get(i.name)
    if (to) remap.set(i.id, to)
  }
  const fixRefs = (d: Dish): Dish => {
    if (!d.items.some((it) => remap.has(it.ingredientId))) return d
    const items: Dish['items'] = []
    for (const it of d.items) {
      const ingredientId = remap.get(it.ingredientId) ?? it.ingredientId
      const prev = items.find((x) => x.ingredientId === ingredientId)
      if (!prev) {
        items.push({ ...it, ingredientId })
        continue
      }
      // после схлопывания в блюде могло оказаться два пункта одного продукта — суммируем
      const cooked =
        prev.cookedGrams !== undefined || it.cookedGrams !== undefined
          ? (prev.cookedGrams ?? prev.grams) + (it.cookedGrams ?? it.grams)
          : undefined
      prev.grams += it.grams
      if (cooked !== undefined) prev.cookedGrams = cooked
    }
    return { ...d, items }
  }

  const dishes = (saved.dishes.length ? saved.dishes : [newDraft()]).map(fixRefs)
  return {
    ingredients,
    dishes,
    recipes: normalizeRecipes(saved.recipes.map(fixRefs)),
    activeDishId: saved.activeDishId && dishes.some((d) => d.id === saved.activeDishId)
      ? saved.activeDishId
      : dishes[0].id,
    settings: migrate(saved.settings),
    favorites: saved.favorites ?? [],
  }
}

type Ctx = Omit<State, 'activeDishId'> & {
  activeDishId: string
  activeDish: Dish | null
  byId: Map<string, Ingredient>
  addIngredient: (i: Ingredient) => void
  updateIngredient: (i: Ingredient) => void
  addItemToDish: (dishId: string, ingredientId: string, grams: number) => void
  undoAddToDish: (dishId: string, ingredientId: string, grams: number) => void
  patchDish: (id: string, patch: Partial<Dish>) => void
  selectDish: (id: string) => void
  newDishDraft: () => void
  removeDish: (id: string) => string | undefined
  restoreDish: (d: Dish, fallbackDraftId?: string, previousActiveDishId?: string) => void
  saveRecipe: (d: Dish) => void
  restoreRecipe: (d: Dish) => void
  updateRecipe: (d: Dish) => void
  removeRecipe: (id: string) => void
  setSettings: (s: Settings) => void
  resetBase: () => void
  favorites: string[]
  toggleFavorite: (id: string) => void
  loadIssue: 'read' | 'corrupt' | null
  recoveryError: string | null
  retryLoad: () => void
  recoverPersistence: () => Promise<void>
  saveError: string | null
  retrySave: () => Promise<void>
}

export function removeDishState(state: State, id: string, fallback?: Dish): State {
  const dishes = state.dishes.filter((d) => d.id !== id)
  const nextDishes = dishes.length ? dishes : [fallback ?? newDraft()]
  return {
    ...state,
    dishes: nextDishes,
    activeDishId: state.activeDishId === id ? nextDishes[0].id : state.activeDishId,
  }
}

export function restoreDishState(state: State, dish: Dish, fallbackDraftId?: string, previousActiveDishId?: string): State {
  const untouchedFallback = state.dishes.find((d) => d.id === fallbackDraftId)
  const dishes = untouchedFallback?.draft && untouchedFallback.name === 'Новое блюдо' &&
    untouchedFallback.items.length === 0 && untouchedFallback.portions === 1 && untouchedFallback.rating === 0 &&
    untouchedFallback.notes === '' && untouchedFallback.weightOverride === undefined &&
    untouchedFallback.created === untouchedFallback.updated
    ? state.dishes.filter((d) => d.id !== fallbackDraftId)
    : state.dishes
  const restored = dishes.some((d) => d.id === dish.id) ? dishes : [...dishes, dish]
  return {
    ...state,
    dishes: restored,
    activeDishId: previousActiveDishId && restored.some((d) => d.id === previousActiveDishId)
      ? previousActiveDishId
      : dish.id,
  }
}

/** отмена «добавить в блюдо»: вычитаем граммы из текущего состава, а не возвращаем старый снимок */
export function undoAddItemState(state: State, dishId: string, ingredientId: string, grams: number): State {
  return {
    ...state,
    dishes: state.dishes.map((d) => {
      if (d.id !== dishId) return d
      let changed = false
      const items: Dish['items'] = []
      for (const it of d.items) {
        if (it.ingredientId !== ingredientId) {
          items.push(it)
          continue
        }
        changed = true
        const left = it.grams - grams
        if (left > 0) items.push({ ...it, grams: left })
      }
      return changed ? { ...d, items, updated: Date.now() } : d
    }),
  }
}

export type LoadResult =
  | { kind: 'ok'; state: State | null }
  | { kind: 'corrupt'; data: unknown }
  | { kind: 'read' }

/** чтение сохранения отдельно от React: битое и нечитаемое различаются */
export async function loadSaved(read: () => Promise<unknown>): Promise<LoadResult> {
  try {
    const saved = await read()
    if (saved == null) return { kind: 'ok', state: null }
    if (!isSavedState(saved)) return { kind: 'corrupt', data: saved }
    return { kind: 'ok', state: restoreState(saved) }
  } catch {
    return { kind: 'read' }
  }
}

/** запись восстановления: копия битых данных уходит первой; при её ошибке основной ключ не трогаем */
export async function writeRecovered(p: {
  issue: 'read' | 'corrupt'
  corruptData: unknown
  state: State
  write: (key: string, value: unknown) => Promise<void>
  now?: number
  id?: string
}): Promise<{ recoveryKey?: string }> {
  let recoveryKey: string | undefined
  if (p.issue === 'corrupt') {
    recoveryKey = `${KEY}.recovery.${p.now ?? Date.now()}.${p.id ?? uid()}`
    await p.write(recoveryKey, p.corruptData)
  }
  await p.write(KEY, p.state)
  return recoveryKey ? { recoveryKey } : {}
}

const SAVE_DELAY = 400

const StoreCtx = createContext<Ctx | null>(null)

export function Store({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(freshState)
  const stateRef = useRef(state)
  stateRef.current = state
  // до конца загрузки UI не рендерим: иначе раннее действие потеряется при подмене state сохранённым
  const [ready, setReady] = useState(false)
  const loaded = useRef(false)
  const genRef = useRef(0)
  const pendingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [loadIssue, setLoadIssue] = useState<'read' | 'corrupt' | null>(null)
  const [corruptData, setCorruptData] = useState<unknown>(null)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const clearPending = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    pendingRef.current = false
  }

  const write = (s: State) => {
    const gen = genRef.current
    return set(KEY, s)
      .then(() => {
        if (gen === genRef.current) setSaveError(null)
      })
      .catch((e) => {
        console.error('kbzhu: не удалось сохранить', e)
        if (gen === genRef.current) setSaveError('Не удалось сохранить изменения.')
      })
  }

  const startLoad = () => {
    const gen = ++genRef.current
    clearPending()
    loaded.current = false
    setReady(false)
    setLoadIssue(null)
    setCorruptData(null)
    setRecoveryError(null)
    setSaveError(null)
    void loadSaved(() => get<unknown>(KEY)).then((r) => {
      if (gen !== genRef.current) return
      if (r.kind === 'corrupt') {
        console.error('kbzhu: сохранение повреждено, старые данные не перезаписываю', r.data)
        setCorruptData(r.data)
        setLoadIssue('corrupt')
      } else if (r.kind === 'read') {
        console.error('kbzhu: не удалось прочитать сохранение')
        setLoadIssue('read')
      } else {
        if (r.state) setState(r.state)
        loaded.current = true
      }
      setReady(true)
    })
  }

  /* загрузка */
  useEffect(() => {
    startLoad()
    return () => { genRef.current++ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* сохранение: откладываем запись, чтобы не писать IndexedDB на каждый символ */
  useEffect(() => {
    if (!loaded.current) return
    pendingRef.current = true
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      if (!pendingRef.current) return
      pendingRef.current = false
      void write(stateRef.current)
    }, SAVE_DELAY)
  }, [state])

  /* досрочный сброс при уходе со страницы; shortcut: при жёстком убийстве вкладки без pagehide/visibilitychange последние ≤SAVE_DELAY мс правок могут потеряться */
  useEffect(() => {
    const flush = () => {
      if (!loaded.current || !pendingRef.current) return
      clearPending()
      void write(stateRef.current)
    }
    const onHidden = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHidden)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = useMemo<Ctx>(() => {
    const byId = new Map(state.ingredients.map((i) => [i.id, i]))
    const activeDish = state.dishes.find((d) => d.id === state.activeDishId) ?? state.dishes[0] ?? null

    return {
      ingredients: state.ingredients,
      dishes: state.dishes,
      recipes: state.recipes,
      settings: state.settings,
      activeDishId: activeDish?.id ?? '',
      activeDish,
      byId,
      favorites: state.favorites,
      loadIssue,
      recoveryError,
      retryLoad: startLoad,
      recoverPersistence: async () => {
        if (!loadIssue) return
        try {
          clearPending()
          // Повреждённые данные сначала копируются в отдельную запись; основной ключ не трогаем при ошибке.
          await writeRecovered({
            issue: loadIssue,
            corruptData,
            state: stateRef.current,
            write: (key, value) => set(key, value),
          })
          loaded.current = true
          setLoadIssue(null)
          setCorruptData(null)
          setRecoveryError(null)
          setSaveError(null)
        } catch (e) {
          console.error('kbzhu: не удалось восстановить сохранение', e)
          setRecoveryError('Не удалось сохранить копию старых данных или записать новое сохранение.')
        }
      },
      saveError,
      retrySave: async () => {
        clearPending()
        await write(stateRef.current)
      },

      undoAddToDish: (dishId, ingredientId, grams) =>
        setState((s) => undoAddItemState(s, dishId, ingredientId, grams)),

      addIngredient: (i) => setState((s) => ({ ...s, ingredients: [...s.ingredients, i] })),
      updateIngredient: (i) =>
        setState((s) => ({ ...s, ingredients: s.ingredients.map((x) => (x.id === i.id ? i : x)) })),

      addItemToDish: (dishId, ingredientId, grams) =>
        setState((s) => ({
          ...s,
          dishes: s.dishes.map((d) => {
            if (d.id !== dishId) return d
            const key = (it: Dish['items'][number]) => it.ingredientId
            const existing = d.items.find((it) => key(it) === ingredientId)
            const items = existing
              ? d.items.map((it) => (key(it) === ingredientId ? { ...it, grams: it.grams + grams } : it))
              : [...d.items, { ingredientId, grams }]
            return { ...d, items, updated: Date.now() }
          }),
        })),

      patchDish: (id, patch) =>
        setState((s) => ({
          ...s,
          dishes: s.dishes.map((d) => (d.id === id ? { ...d, ...patch, updated: Date.now() } : d)),
        })),

      selectDish: (id) => setState((s) => ({ ...s, activeDishId: id })),

      newDishDraft: () =>
        setState((s) => {
          const d = newDraft(`Блюдо ${s.dishes.length + 1}`)
          return { ...s, dishes: [...s.dishes, d], activeDishId: d.id }
        }),

      removeDish: (id) => {
        const fallback = state.dishes.length === 1 && state.dishes[0].id === id ? newDraft() : undefined
        setState((s) => removeDishState(s, id, fallback))
        return fallback?.id
      },

      restoreDish: (d, fallbackDraftId, previousActiveDishId) =>
        setState((s) => restoreDishState(s, d, fallbackDraftId, previousActiveDishId)),

      saveRecipe: (d) => setState((s) => ({ ...s, recipes: [{ ...d, id: uid(), draft: false }, ...s.recipes] })),
      restoreRecipe: (d) => setState((s) => ({
        ...s,
        recipes: s.recipes.some((x) => x.id === d.id) ? s.recipes : [{ ...d, draft: false }, ...s.recipes],
      })),
      updateRecipe: (d) =>
        setState((s) => ({ ...s, recipes: s.recipes.map((x) => (x.id === d.id ? { ...d, draft: false } : x)) })),
      removeRecipe: (id) => setState((s) => ({ ...s, recipes: s.recipes.filter((x) => x.id !== id) })),

      setSettings: (settings) => setState((s) => ({ ...s, settings })),

      toggleFavorite: (id) =>
        setState((s) => ({
          ...s,
          favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id],
        })),

      resetBase: () =>
        setState((s) => ({
          ...s,
          ingredients: [
            ...BASE_INGREDIENTS.map((b) => ({ ...b })),
            ...s.ingredients.filter((i) => i.source !== 'base'),
          ],
        })),
    }
  }, [state, loadIssue, corruptData, recoveryError, saveError])

  return <StoreCtx.Provider value={value}>{ready ? children : null}</StoreCtx.Provider>
}

export function useStore() {
  const c = useContext(StoreCtx)
  if (!c) throw new Error('Store missing')
  return c
}
