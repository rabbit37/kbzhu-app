import { useStore, type Scheme, type ThemeId } from '../lib/store'
import { Sheet } from '../ui'

const THEMES: { id: ThemeId; name: string; light: string[]; dark: string[] }[] = [
  { id: 'noon',   name: 'Полдень',  light: ['#EFF1EE', '#B4552B', '#FFB067'], dark: ['#0B0D0E', '#F2A45C', '#1B6F5E'] },
  { id: 'rose',   name: 'Роза',     light: ['#F8EFEE', '#8E1F3E', '#E07896'], dark: ['#1C0E13', '#F0B3C3', '#A02846'] },
  { id: 'teal',   name: 'Бирюза',   light: ['#E7F3F2', '#0C6157', '#52C7B8'], dark: ['#06110F', '#74DCCB', '#14786A'] },
  { id: 'peach',  name: 'Персик',   light: ['#FBEFE8', '#AE3D1F', '#FF9A5A'], dark: ['#170E09', '#F7A97C', '#963C14'] },
  { id: 'lavender', name: 'Лаванда', light: ['#F2EEF8', '#5B3BA8', '#B296FF'], dark: ['#0E0B16', '#C0ABF7', '#5032A0'] },
]

const SCHEMES: { id: Scheme; label: string }[] = [
  { id: 'auto', label: 'Авто' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
]

export default function SettingsSheet(p: {
  theme: ThemeId
  scheme: Scheme
  onTheme: (t: ThemeId) => void
  onScheme: (s: Scheme) => void
  onClose: () => void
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
              const [bg, accent, glow] = p.scheme === 'dark' ? t.dark : t.light
              return (
                <button
                  key={t.id}
                  className="theme-swatch"
                  aria-pressed={p.theme === t.id}
                  onClick={() => p.onTheme(t.id)}
                >
                  <div
                    className="theme-swatch__preview"
                    style={{ background: `radial-gradient(120% 100% at 15% 0%, ${glow}55, transparent 70%), ${bg}` }}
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
        </div>

        <hr className="divider" />

        <button
          className="btn btn--ghost btn--full"
          style={{ minHeight: 46 }}
          onClick={() => {
            resetBase()
            p.onClose()
          }}
        >
          Вернуть базовые продукты
        </button>
        <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
          Свои продукты и рецепты не удаляются. Все данные — только на этом устройстве.
        </p>
      </div>
    </Sheet>
  )
}
