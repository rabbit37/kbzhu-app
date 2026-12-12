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

type State = {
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

type Ctx = Omit<State, 'activeDishId'> & {
  activeDishId: string
  activeDish: Dish | null
  byId: Map<string, Ingredient>
  addIngredient: (i: Ingredient) => void
  updateIngredient: (i: Ingredient) => void
  removeIngredient: (id: string) => void
  addItemToDish: (dishId: string, ingredientId: string, grams: number) => void
  patchDish: (id: string, patch: Partial<Dish>) => void
  selectDish: (id: string) => void
  newDishDraft: () => void
  removeDish: (id: string) => void
  restoreDish: (d: Dish) => void
  saveRecipe: (d: Dish) => void
  updateRecipe: (d: Dish) => void
  removeRecipe: (id: string) => void
  setSettings: (s: Settings) => void
  resetBase: () => void
  favorites: string[]
  toggleFavorite: (id: string) => void
}

const StoreCtx = createContext<Ctx | null>(null)

export function Store({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(freshState)
  const loaded = useRef(false)

  /* загрузка */
  useEffect(() => {
    let alive = true
    get<State>(KEY)
      .then((saved) => {
        if (!alive) return
        if (saved) {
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
          const dishes = saved.dishes?.length ? saved.dishes : [newDraft()]
          setState({
            ingredients: [
              ...BASE_INGREDIENTS.filter((b) => !editedNames.has(b.name)).map((b) => ({ ...b })),
              ...editedBase,
              ...mine,
            ],
            dishes,
            recipes: saved.recipes ?? [],
            activeDishId: saved.activeDishId && dishes.some((d) => d.id === saved.activeDishId)
              ? saved.activeDishId
              : dishes[0].id,
            settings: migrate(saved.settings),
            favorites: saved.favorites ?? [],
          })
        }
        loaded.current = true
      })
      .catch(() => { loaded.current = true })
    return () => { alive = false }
  }, [])

  /* сохранение */
  useEffect(() => {
    if (!loaded.current) return
    void set(KEY, state)
  }, [state])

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

      addIngredient: (i) => setState((s) => ({ ...s, ingredients: [...s.ingredients, i] })),
      updateIngredient: (i) =>
        setState((s) => ({ ...s, ingredients: s.ingredients.map((x) => (x.id === i.id ? i : x)) })),
      removeIngredient: (id) =>
        setState((s) => ({
          ...s,
          ingredients: s.ingredients.filter((x) => x.id !== id),
          dishes: s.dishes.map((d) => ({ ...d, items: d.items.filter((it) => it.ingredientId !== id) })),
          recipes: s.recipes.map((d) => ({ ...d, items: d.items.filter((it) => it.ingredientId !== id) })),
        })),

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

      removeDish: (id) =>
        setState((s) => {
          const left = s.dishes.filter((d) => d.id !== id)
          const dishes = left.length ? left : [newDraft()]
          return {
            ...s,
            dishes,
            activeDishId: s.activeDishId === id ? dishes[0].id : s.activeDishId,
          }
        }),

      restoreDish: (d) =>
        setState((s) => ({
          ...s,
          dishes: s.dishes.some((x) => x.id === d.id) ? s.dishes : [d, ...s.dishes],
          activeDishId: d.id,
        })),

      saveRecipe: (d) => setState((s) => ({ ...s, recipes: [{ ...d, draft: false }, ...s.recipes] })),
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
  }, [state])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useStore() {
  const c = useContext(StoreCtx)
  if (!c) throw new Error('Store missing')
  return c
}
