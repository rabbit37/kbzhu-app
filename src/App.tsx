import { useEffect, useMemo, useState, type JSX } from 'react'
import { useStore, type Scheme, type ThemeId } from './lib/store'
import type { Ingredient } from './lib/calc'
import { Icon, Toasts, type Toast } from './ui'
import IngredientsView from './views/Ingredients'
import DishView from './views/Dish'
import RecipesView from './views/Recipes'
import SettingsSheet from './views/Settings'

export type Tab = 'ingredients' | 'dish' | 'recipes'
export type ToastApi = { push: (t: Omit<Toast, 'id'>) => void; remove: (id: string) => void }

const TABS: { id: Tab; label: string; icon: (p: { size?: number }) => JSX.Element }[] = [
  { id: 'ingredients', label: 'Продукты', icon: Icon.scan },
  { id: 'dish', label: 'Блюдо', icon: Icon.dish },
  { id: 'recipes', label: 'Рецепты', icon: Icon.book },
]

export default function App() {
  const { settings, setSettings, activeDish, addItemToDish, undoAddToDish, loadIssue, retryLoad, recoverPersistence, recoveryError, saveError, retrySave } = useStore()
  const [tab, setTab] = useState<Tab>('dish')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const updateViewportBucket = () => {
      const w = document.documentElement.clientWidth
      root.dataset.device = w <= 375 ? 'compact' : w <= 400 ? 'narrow' : w <= 420 ? 'medium' : w <= 440 ? 'wide' : 'tablet'
    }
    updateViewportBucket()
    window.addEventListener('resize', updateViewportBucket, { passive: true })
    return () => window.removeEventListener('resize', updateViewportBucket)
  }, [])

  const systemDark = useSystemDark()
  const scheme: 'light' | 'dark' =
    settings.scheme === 'auto' ? (systemDark ? 'dark' : 'light') : settings.scheme

  useEffect(() => {
    const root = document.documentElement
    root.dataset.light = settings.light
    root.dataset.dark = settings.dark
    root.dataset.theme = scheme === 'dark' ? settings.dark : settings.light
    root.dataset.scheme = scheme
    root.dataset.font = settings.font
    const meta = document.querySelector('meta[name="theme-color"]')
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
    if (meta && bg) meta.setAttribute('content', bg)
  }, [settings.light, settings.dark, settings.font, scheme])

  const toastApi = useMemo<ToastApi>(
    () => ({
      push: (t) => setToasts((cur) => [...cur, { ...t, id: Math.random().toString(36).slice(2) }]),
      remove: (id) => setToasts((cur) => cur.filter((x) => x.id !== id)),
    }),
    [],
  )

  return (
    <div className="app">
      {loadIssue && (
        <section className="glass card" role="alert" style={{ margin: 12, marginBottom: 0 }}>
          <strong>{loadIssue === 'corrupt' ? 'Сохранение повреждено' : 'Не удалось прочитать сохранение'}</strong>
          <p className="muted" style={{ margin: '6px 0 10px' }}>
            {loadIssue === 'corrupt'
              ? 'Старые данные не изменены. Можно сохранить их копию отдельно и явно заменить сохранение текущими данными.'
              : 'Изменения пока не сохраняются. Повторите чтение; если оно не поможет, можно явно записать текущие данные поверх сохранения.'}
          </p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn--ghost" onClick={retryLoad}>Повторить чтение</button>
            <button className="btn" onClick={() => {
              if (loadIssue === 'read' && !confirm('Сохранение не прочитано. Записать текущие данные поверх него?')) return
              void recoverPersistence()
            }}>
              {loadIssue === 'corrupt' ? 'Сохранить копию и начать заново' : 'Явно сохранить текущие данные'}
            </button>
          </div>
          {recoveryError && <p role="alert" style={{ marginBottom: 0 }}>{recoveryError}</p>}
        </section>
      )}
      {!loadIssue && saveError && (
        <section className="glass card" role="alert" style={{ margin: 12, marginBottom: 0 }}>
          <strong>Не удалось сохранить изменения</strong>
          <p className="muted" style={{ margin: '6px 0 10px' }}>{saveError}</p>
          <button className="btn" onClick={() => void retrySave()}>Повторить сохранение</button>
        </section>
      )}
      {tab === 'ingredients' && (
        <IngredientsView
          toast={toastApi}
          onOpenSettings={() => setSettingsOpen(true)}
          onAddToDish={(ing: Ingredient, grams: number) => {
            if (!activeDish) return
            const dishId = activeDish.id
            const had = activeDish.items.find((it) => it.ingredientId === ing.id)
            addItemToDish(dishId, ing.id, grams)
            toastApi.push(
              had
                ? {
                    text: `«${ing.name}» суммирован — стало ${had.grams + grams} г`,
                    action: { label: 'Вернуть', run: () => undoAddToDish(dishId, ing.id, grams) },
                  }
                : { text: `${ing.name} · ${grams} г → «${activeDish.name}»` },
            )
            setTab('dish')
          }}
        />
      )}
      {tab === 'dish' && <DishView toast={toastApi} onOpenSettings={() => setSettingsOpen(true)} />}
      {tab === 'recipes' && <RecipesView toast={toastApi} onOpenSettings={() => setSettingsOpen(true)} />}

      <nav className="tabbar" aria-label="Разделы">
        <div
          className="tabbar__inner"
          role="tablist"
          aria-label="Разделы"
          style={{ ['--tab-index' as string]: Math.max(0, TABS.findIndex((t) => t.id === tab)) }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              className="tab"
              aria-selected={tab === t.id}
              role="tab"
              onClick={() => {
                // повторный тап по своей вкладке возвращает список в начало (п.8)
                if (tab === t.id) window.scrollTo({ top: 0, behavior: 'smooth' })
                setTab(t.id)
              }}
            >
              <t.icon size={21} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <Toasts items={toasts} onDone={toastApi.remove} />

      {settingsOpen && (
        <SettingsSheet
          light={settings.light}
          dark={settings.dark}
          scheme={settings.scheme}
          font={settings.font}
          toast={toastApi}
          onLight={(light: ThemeId) => setSettings({ ...settings, light })}
          onDark={(dark: ThemeId) => setSettings({ ...settings, dark })}
          onScheme={(scheme: Scheme) => setSettings({ ...settings, scheme })}
          onFont={(font) => setSettings({ ...settings, font })}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}

function useSystemDark() {
  const [dark, setDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e: MediaQueryListEvent) => setDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return dark
}
