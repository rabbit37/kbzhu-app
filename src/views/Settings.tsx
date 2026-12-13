import { BASE_INGREDIENTS } from '../lib/base'
import { useStore, type FontId, type Scheme, type ThemeId } from '../lib/store'
import { Sheet } from '../ui'
import type { ToastApi } from '../App'

const THEMES: { id: ThemeId; name: string; light: string[]; dark: string[] }[] = [
  { id: 'noon',     name: 'Полдень',  light: ['#EDF0EA', '#A8490F', '#FF9E42'], dark: ['#0B0C0B', '#FFA95C', '#1B6F5E'] },
  { id: 'rose',     name: 'Роза · вино', light: ['#F7DDE3', '#8B1237', '#E9568C'], dark: ['#1C0E13', '#FFAEC2', '#B41444'] },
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

/** шрифты лежат в src/assets/fonts; 10 пар «кириллица + латиница» */
const FONTS: { id: FontId; name: string; hint: string }[] = [
  { id: 'inter', name: 'Inter', hint: 'Нейтральный, как в iOS' },
  { id: 'manrope', name: 'Manrope', hint: 'Геометричный, чёткие цифры' },
  { id: 'golos', name: 'Golos Text', hint: 'Русский характер' },
  { id: 'onest', name: 'Onest', hint: 'Спокойный, современный' },
  { id: 'nunito', name: 'Nunito', hint: 'Мягкий и тёплый' },
  { id: 'rubik', name: 'Rubik', hint: 'Плотный, уверенный' },
  { id: 'jost', name: 'Jost', hint: 'Тонкий, почти журнальный' },
  { id: 'comfortaa', name: 'Comfortaa', hint: 'Округлый, дружелюбный' },
  { id: 'lora', name: 'Lora', hint: 'Книжный, с засечками' },
  { id: 'serif', name: 'Source Serif', hint: 'Редакторский, строгий' },
]

export default function SettingsSheet(p: {
  light: ThemeId
  dark: ThemeId
  scheme: Scheme
  font: FontId
  onLight: (t: ThemeId) => void
  onDark: (t: ThemeId) => void
  onScheme: (s: Scheme) => void
  onFont: (f: FontId) => void
  onClose: () => void
  toast: ToastApi
}) {
  const { resetBase } = useStore()

  const swatches = (active: ThemeId, onPick: (t: ThemeId) => void, dark: boolean) => (
    <div className="theme-grid">
      {THEMES.map((t) => {
        const [bg, accent, glow] = dark ? t.dark : t.light
        return (
          <button
            key={t.id}
            className="theme-swatch"
            aria-pressed={active === t.id}
            onClick={() => onPick(t.id)}
          >
            <div
              className="theme-swatch__preview"
              style={{ background: `radial-gradient(120% 100% at 18% 0%, ${glow}aa, transparent 72%), ${bg}` }}
            >
              <div className="theme-swatch__accent" style={{ background: accent }} />
            </div>
            <div className="theme-swatch__name">{t.name}</div>
          </button>
        )
      })}
    </div>
  )

  return (
    <Sheet title="Внешний вид" onClose={p.onClose}>
      <div className="stack" style={{ gap: 20 }}>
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
          <span className="label">Светлая тема</span>
          {swatches(p.light, p.onLight, false)}
        </div>

        <div>
          <span className="label">Тёмная тема</span>
          {swatches(p.dark, p.onDark, true)}
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 12, lineHeight: 1.45 }}>
            Светлую и тёмную выбираете отдельно — например, светлое «Роза · вино», а тёмное
            «Графит».
          </p>
        </div>

        <div>
          <span className="label">Шрифт</span>
          <div className="font-list">
            {FONTS.map((f) => (
              <button
                key={f.id}
                className="font-row"
                aria-pressed={p.font === f.id}
                onClick={() => p.onFont(f.id)}
                style={{ fontFamily: `var(--font-${f.id})` }}
              >
                <span className="font-row__sample">Аа 123</span>
                <span className="font-row__text">
                  <span className="font-row__name">{f.name}</span>
                  <span className="font-row__hint">{f.hint}</span>
                </span>
                {p.font === f.id && <span className="font-row__check">✓</span>}
              </button>
            ))}
          </div>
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
            Вернёт калорийность {BASE_INGREDIENTS.length} базовых продуктов к исходной. Свои продукты и рецепты не
            удаляются. Все данные — только на этом устройстве.
          </p>
        </div>
      </div>
    </Sheet>
  )
}
