import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { numText, parseNum, type Macros } from './lib/calc'

/* ---------- иконки ---------- */
export const Icon = {
  scan: (p: { size?: number }) => (
    <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16M3 12h18" />
    </svg>
  ),
  dish: (p: { size?: number }) => (
    <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11h18M5 11a7 7 0 0 1 14 0M2 15h20M2 19h20" />
    </svg>
  ),
  book: (p: { size?: number }) => (
    <svg width={p.size ?? 22} height={p.size ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5.5A2.5 2.5 0 0 1 6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5Z" />
    </svg>
  ),
  search: (p: { size?: number }) => (
    <svg width={p.size ?? 18} height={p.size ?? 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  ),
  plus: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  minus: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M5 12h14" />
    </svg>
  ),
  close: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  trash: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </svg>
  ),
  star: (p: { size?: number; filled?: boolean }) => (
    <svg width={p.size ?? 26} height={p.size ?? 26} viewBox="0 0 24 24" fill={p.filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.5 9.7l5.9-.8z" />
    </svg>
  ),
  gear: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
    </svg>
  ),
  check: (p: { size?: number }) => (
    <svg width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m4 12.5 5 5L20 6.5" />
    </svg>
  ),
}

/* ---------- степпер с вводом ---------- */
export function Stepper(p: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  unit?: string
  ariaLabel?: string
  autoFocus?: boolean
}) {
  const { value, onChange, step = 10, min = 0, unit = 'г' } = p
  const [text, setText] = useState(numText(value))
  const [focus, setFocus] = useState(false)

  useEffect(() => {
    if (!focus) setText(numText(value))
  }, [value, focus])

  const commit = (raw: string) => {
    const n = parseNum(raw)
    onChange(Number.isFinite(n) && n >= min ? n : min)
  }

  return (
    <div className="stepper">
      <button type="button" aria-label="Уменьшить" onClick={() => onChange(Math.max(min, value - step))}>
        <Icon.minus size={17} />
      </button>
      <input
        inputMode="decimal"
        aria-label={p.ariaLabel ?? 'Вес'}
        value={text}
        autoFocus={p.autoFocus}
        onFocus={(e) => {
          setFocus(true)
          // число сразу выделено: не надо целиться курсором, чтобы заменить 250 на 300
          e.target.select()
        }}
        onBlur={(e) => { setFocus(false); commit(e.target.value) }}
        onChange={(e) => {
          setText(e.target.value)
          const n = parseNum(e.target.value)
          if (Number.isFinite(n) && n >= min) onChange(n)
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
      />
      <span className="stepper__unit">{unit}</span>
      <button type="button" aria-label="Увеличить" onClick={() => onChange(value + step)}>
        <Icon.plus size={17} />
      </button>
    </div>
  )
}

/* ---------- числовое поле ---------- */
/** локальный текст, чтобы «10,» не превращалось в «10» посреди ввода; число уходит в onChange сразу */
export function NumField(p: {
  value: number
  onChange: (n: number) => void
  className?: string
  label?: string
  ariaLabel?: string
  autoFocus?: boolean
  placeholder?: string
}) {
  const [text, setText] = useState(() => numText(p.value))
  const [focus, setFocus] = useState(false)
  useEffect(() => {
    if (!focus) setText(numText(p.value))
  }, [p.value, focus])
  const input = (
    <input
      className={p.className ?? 'input input--num'}
      inputMode="decimal"
      aria-label={p.ariaLabel ?? p.label}
      aria-invalid={text !== '' && !Number.isFinite(parseNum(text)) || undefined}
      value={text}
      autoFocus={p.autoFocus}
      placeholder={p.placeholder}
      onFocus={(e) => { setFocus(true); e.target.select() }}
      onBlur={(e) => {
        setFocus(false)
        const n = parseNum(e.target.value)
        const v = Number.isFinite(n) && n >= 0 ? n : 0
        if (v !== p.value) p.onChange(v)
        setText(numText(v))
      }}
      onChange={(e) => {
        setText(e.target.value)
        const n = parseNum(e.target.value)
        if (e.target.value !== '' && Number.isFinite(n) && n >= 0) p.onChange(n)
      }}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
    />
  )
  if (!p.label) return input
  return (
    <label className="field grow">
      <span className="label">{p.label}</span>
      {input}
    </label>
  )
}

/* ---------- свайп-удаление ---------- */
export function SwipeRow(p: { children: ReactNode; onDelete: () => void }) {
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number; open: boolean } | null>(null)

  const W = 96
  const clamp = (v: number) => Math.max(-W, Math.min(0, v))

  return (
    <div className="swipe" style={dx < 0 ? { touchAction: 'none' } : undefined}>
      <button
        className="swipe__action"
        style={{ display: dx < 0 ? 'grid' : undefined, opacity: dx < 0 ? 1 : undefined, pointerEvents: dx < 0 ? 'auto' : undefined }}
        onClick={p.onDelete}
        aria-label="Удалить строку"
      >
        <Icon.trash size={18} />
        Удалить
      </button>
      <div
        className="swipe__body"
        role="group"
        tabIndex={0}
        aria-label="Строка смахивания; нажмите Delete для удаления"
        style={{ transform: `translateX(${dx}px)`, transition: start.current ? 'none' : undefined }}
        onKeyDown={(e) => {
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault()
            p.onDelete()
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return
          start.current = { x: e.clientX, y: e.clientY, open: dx < 0 }
          // захват указателя, иначе iOS/webkit теряет pointermove и строка «залипает»
          try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* старые движки */ }
        }}
        onPointerMove={(e) => {
          const s = start.current
          if (!s) return
          const ddx = e.clientX - s.x
          const ddy = e.clientY - s.y
          if (Math.abs(ddy) > Math.abs(ddx) + 6) { start.current = null; setDx(0); return }
          // горизонтальный жест уже распознан — гасим вертикальный скролл под пальцем
          setDx(clamp((s.open ? -W : 0) + ddx))
        }}
        onPointerUp={() => {
          setDx((d) => (d < -W / 2 ? -W : 0))
          start.current = null
        }}
        onPointerCancel={() => { setDx(0); start.current = null }}
        onLostPointerCapture={() => { start.current = null; setDx((d) => (d < -W / 2 ? -W : 0)) }}
      >
        {p.children}
      </div>
    </div>
  )
}

/* ---------- шторка ---------- */
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

export function Sheet(p: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number } | null>(null)
  const [dy, setDy] = useState(0)

  // фокус внутрь при открытии и назад на триггер при закрытии; Tab не выходит за диалог
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    const root = sheet.current
    if (root && !root.contains(document.activeElement)) {
      root.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }
    return () => { if (prevFocus?.isConnected) prevFocus.focus() }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { p.onClose(); return }
      if (e.key !== 'Tab') return
      const root = sheet.current
      if (!root) return
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((el) => el.getClientRects().length > 0)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!root.contains(active)) { e.preventDefault(); first.focus() }
      else if (e.shiftKey && active === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [p])

  const end = () => {
    const d = dy
    drag.current = null
    if (d > 96) p.onClose()
    else setDy(0)
  }

  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={p.onClose} />
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={p.title}
        ref={sheet}
        style={dy ? { transform: `translateY(${dy}px)`, animation: 'none' } : undefined}
        onPointerDown={(e) => {
          // свайп вниз закрывает шторку; не мешаем полям и кнопкам и скроллу списка
          if ((e.target as HTMLElement).closest('input,textarea,select,button,a')) return
          const body = sheet.current?.querySelector('.sheet__body')
          if (body && body.scrollTop > 0) return
          drag.current = { y: e.clientY }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const d = e.clientY - drag.current.y
          setDy(d > 0 ? d : 0)
        }}
        onPointerUp={end}
        onPointerCancel={() => { drag.current = null; setDy(0) }}
      >
        <div className="sheet__grip" />
        <div className="sheet__head">
          <h2 className="sheet__title">{p.title}</h2>
          <button className="icon-btn" onClick={p.onClose} aria-label="Закрыть"><Icon.close size={18} /></button>
        </div>
        <div className="sheet__body">{p.children}</div>
        {p.foot && <div className="sheet__foot">{p.foot}</div>}
      </div>
    </>,
    document.body,
  )
}

/* ---------- тосты ---------- */
export type Toast = { id: string; text: string; action?: { label: string; run: () => void } }

export function Toasts(p: { items: Toast[]; onDone: (id: string) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {p.items.map((t) => (
        <ToastItem key={t.id} t={t} onDone={p.onDone} />
      ))}
    </div>
  )
}

function ToastItem(p: { t: Toast; onDone: (id: string) => void }) {
  const { t, onDone } = p
  useEffect(() => {
    const timer = setTimeout(() => onDone(t.id), 5000)
    return () => clearTimeout(timer)
  }, [t.id, onDone])
  return (
    <div className="toast">
      <span>{t.text}</span>
      {t.action && (
        <button onClick={() => { t.action!.run(); onDone(t.id) }}>{t.action.label}</button>
      )}
    </div>
  )
}

/* ---------- звёзды ---------- */
export function Stars(p: { value: number; onChange?: (v: 1 | 2 | 3 | 4 | 5) => void; size?: number }) {
  return (
    <div className="stars" role={p.onChange ? 'radiogroup' : undefined} aria-label="Оценка">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={'star' + (n <= p.value ? ' is-on' : '')}
          aria-label={`${n} из 5`}
          aria-checked={p.value === n}
          role={p.onChange ? 'radio' : undefined}
          disabled={!p.onChange}
          onClick={() => p.onChange?.(n as 1 | 2 | 3 | 4 | 5)}
        >
          <Icon.star size={p.size ?? 24} filled={n <= p.value} />
        </button>
      ))}
    </div>
  )
}

/* ---------- блок итогов ---------- */
export const fmt = (n: number | undefined, d = 0) => (n === undefined ? '—' : n.toFixed(d).replace('.', ','))

/** сетка КБЖУ: пустые значения показываем как «—», а не как 0 */
export function MacroGrid(p: { m: Macros; kcalLabel?: string }) {
  const m = p.m
  return (
    <div className="totals__grid">
      <div className="totals__cell"><b>{fmt(m.kcal)}</b><span>{p.kcalLabel ?? 'ККАЛ'}</span></div>
      <div className="totals__cell"><b style={{ color: 'var(--p)' }}>{fmt(m.protein, 1)}</b><span>БЕЛКИ</span></div>
      <div className="totals__cell"><b style={{ color: 'var(--f)' }}>{fmt(m.fat, 1)}</b><span>ЖИРЫ</span></div>
      <div className="totals__cell"><b style={{ color: 'var(--c)' }}>{fmt(m.carbs, 1)}</b><span>УГЛЕВ.</span></div>
    </div>
  )
}

export function MacroChips(p: { m: Macros }) {
  const m = p.m
  return (
    <>
      <span className="chip chip--p">Б {fmt(m.protein, 1)}</span>
      <span className="chip chip--f">Ж {fmt(m.fat, 1)}</span>
      <span className="chip chip--c">У {fmt(m.carbs, 1)}</span>
    </>
  )
}

export function Totals(p: { per100: Macros | null; total: Macros; weight: number; unit?: string }) {
  const a = p.per100
  return (
    <div className="totals">
      <div className="totals__hero">
        <b>{a ? fmt(a.kcal) : '—'}</b>
        <span>ккал / 100 г</span>
      </div>
      <MacroGrid m={p.total} kcalLabel="ККАЛ ВСЕГО" />
      <div className="row" style={{ marginTop: 10, gap: 6, flexWrap: 'wrap' }}>
        <span className="chip">{fmt(p.weight)} г{p.unit ? ' ' + p.unit : ''}</span>
        {p.total.fiber !== undefined && <span className="chip">Клетчатка {fmt(p.total.fiber, 1)}</span>}
        {p.total.salt !== undefined && <span className="chip">Соль {fmt(p.total.salt, 2)}</span>}
        {p.total.satFat !== undefined && <span className="chip">Насыщ. жиры {fmt(p.total.satFat, 1)}</span>}
      </div>
    </div>
  )
}

export function Empty(p: { title: string; text: string; icon?: ReactNode }) {
  return (
    <div className="empty">
      {p.icon && <div className="empty__icon">{p.icon}</div>}
      <div className="empty__title">{p.title}</div>
      <div className="empty__text">{p.text}</div>
    </div>
  )
}
