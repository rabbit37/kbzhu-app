import { useStore, type Scheme, type ThemeId } from '../lib/store'
import { Sheet } from '../ui'
import type { ToastApi } from '../App'

const THEMES: { id: ThemeId; name: string; light: string[]; dark: string[] }[] = [
  { id: 'noon',     name: 'Полдень',  light: ['#EDF0EA', '#A8490F', '#FF9E42'], dark: ['#0B0C0B', '#FFA95C', '#1B6F5E'] },
  { id: 'rose',     name: 'Роза · вино', light: ['#F9E9EC', '#8B1237', '#E25C85'], dark: ['#1C0E13', '#FFAEC2', '#B41444'] },
  { id: 'teal',     name: 'Бирюза',   light: ['#DEEFEE', '#00564C', '#2EBEAC'], dark: ['#06110F', '#6FE6D2', '#0C806E'] },
  { id: 'peach',    name: 'Персик',   light: ['#FDEADF', '#AC330F', '#FF8A42'], dark: ['#170E09', '#FFAE7E', '#A03A10'] },
  { id: 'lavender', name: 'Лаванда',  light: ['#F0EAF9', '#512E9E', '#A07AFF'], dark: ['#0E0B16', '#C5B0FF', '#5E34BE'] },
  { id: 'ocean',    name: 'Океан',    light: ['#E6EFF8', '#13457E', '#549EF4'], dark: ['#070F18', '#8CC3FF', '#1860AA'] },
  { id: 'forest',   name: 'Лес',      light: ['#E7F0E3', '#2A5A1C', '#7EC24E'], dark: ['#0A1208', '#B4EA88', '#36781E'] },
  { id: 'sand',     name: 'Песок',    light: ['#F4EBD9', '#7C5210', '#E8B860'], dark: ['#141009', '#F0C686', '#A06E1E'] },
  { id: 'graphite', name: 'Графит',   light: ['#EAECEF', '#26333F', '#829CB4'], dark: ['#0A0C0F', '#BFD3E4', '#506E8C'] },
  { id: 'cocoa',    name: 'Какао',    light: ['#F1E7DF', '#5C2E12', '#C48052'], dark: ['#120C09', '#EBB295', '#824622'] },
]

const SCHEMES: { id: Scheme; label: string }[] = [
  { id: 'auto', label: 'Авто' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
]

export default function SettingsSheet(p: {
  theme: ThemeId
  scheme: Scheme
  dark: boolean
  onTheme: (t: ThemeId) => void
  onScheme: (s: Scheme) => void
  onClose: () => void
  toast: ToastApi
}) {
  const { resetBase } = useStore()

  return (
    <Sheet title="Внешний вид" onClose={p.onClose}>
      <div className="stack" style={{ gap: 18 }}>
        <div>
          <span className="label">Режим</span>
          <div className="segmented" role="group" aria-label="Светлая или тёмная">
            {SCHEMES.map((s) => (
              <button key={s.id} aria-pressed={p.scheme === s.id} onClick={() => p.onScheme(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
            «Авто» следует системной теме iPhone.
          </p>
        </div>

        <div>
          <span className="label">Цвет</span>
          <div className="theme-grid">
            {THEMES.map((t) => {
              const [bg, accent, glow] = p.dark ? t.dark : t.light
              return (
                <button
                  key={t.id}
                  className="theme-swatch"
                  aria-pressed={p.theme === t.id}
                  onClick={() => p.onTheme(t.id)}
                >
                  <div
                    className="theme-swatch__preview"
                    style={{ background: `radial-gradient(120% 100% at 15% 0%, ${glow}88, transparent 72%), ${bg}` }}
                  >
                    <div className="theme-swatch__accent" style={{ background: accent }} />
                  </div>
                  <div>
                    <div className="theme-swatch__name">{t.name}</div>
                  </div>
                </button>
              )
            })}
          </div>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
            Каждая тема — в светлой и тёмной версии. Переключается режимом выше.
          </p>
        </div>

        <hr className="divider" />

        <div>
          <span className="label">Базовые продукты</span>
          <button
            className="btn btn--ghost btn--full"
            style={{ minHeight: 46 }}
            onClick={() => {
              resetBase()
              p.toast.push({ text: 'Правки базовых продуктов сброшены' })
              p.onClose()
            }}
          >
            Сбросить правки базы
          </button>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 11.5 }}>
            Вернёт калорийность 89 базовых продуктов к исходной. Свои продукты и рецепты не
            удаляются. Все данные — только на этом устройстве.
          </p>
        </div>
      </div>
    </Sheet>
  )
}
