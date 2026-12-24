import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { roundAll, type Ingredient } from '../lib/calc'
import { lookupBarcode, searchOff } from '../lib/off'
import { uid, useStore } from '../lib/store'
import { Icon, NumField, Sheet, Stepper, Totals } from '../ui'
import type { ToastApi } from '../App'
import { scale } from '../lib/calc'

type Props = {
  toast: ToastApi
  onAddToDish: (ing: Ingredient, grams: number) => void
  onOpenSettings: () => void
}

/** строка продукта: слева название, справа — звёздочка «в избранное» */
function ProductRow({ r, i, fav, onPick, onFav, right, animate = true }: {
  r: Ingredient
  i: number
  fav: boolean
  onPick: () => void
  onFav: () => void
  right?: ReactNode
  animate?: boolean
}) {
  return (
    <div className={'item-row' + (animate ? '' : ' item-row--static')} style={{ ['--i' as string]: i }}>
      <button
        className="item"
        style={{ border: 0, textAlign: 'left', background: 'transparent', color: 'inherit' }}
        onClick={onPick}
      >
        <div className="grow">
          <div className="item__name">{r.name}</div>
          <div className="item__meta">
            {r.brand ? r.brand + ' · ' : ''}
            {Math.round(r.kcal)} ккал · Б {r.protein ?? '—'} · Ж {r.fat ?? '—'} · У {r.carbs ?? '—'}
          </div>
        </div>
        {right}
      </button>
      <button
        className={'star' + (fav ? ' is-on' : '')}
        aria-label={fav ? 'Убрать из избранного' : 'В избранное'}
        aria-pressed={fav}
        onClick={onFav}
      >
        <Icon.star size={18} filled={fav} />
      </button>
    </div>
  )
}

export default function IngredientsView({ toast, onAddToDish, onOpenSettings }: Props) {
  const { ingredients, byId, favorites, toggleFavorite, addIngredient } = useStore()
  const [q, setQ] = useState('')
  const [online, setOnline] = useState<'idle' | 'loading' | 'done' | 'empty' | 'error'>('idle')
  const [offResults, setOffResults] = useState<Ingredient[]>([])
  const [picked, setPicked] = useState<Ingredient | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [baseOpen, setBaseOpen] = useState(false)
  const [baseShown, setBaseShown] = useState(60)

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const mine = useMemo(
    () => ingredients.filter((i) => i.source !== 'base').sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [ingredients],
  )
  const favList = useMemo(
    () => favorites.map((id) => byId.get(id)).filter((x): x is Ingredient => !!x),
    [favorites, byId],
  )
  const isFav = (id: string) => favSet.has(id)
  const baseAll = useMemo(
    () => ingredients.filter((i) => i.source === 'base').sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [ingredients],
  )
  const searching = !!q.trim()
  const local = useMemo(() => {
    if (!searching) return mine
    const s = q.trim().toLowerCase()
    const fromMine = mine.filter((i) => i.name.toLowerCase().includes(s))
    const seen = new Set(fromMine.map((i) => i.name.toLowerCase()))
    const fromBase = baseAll
      .map((i) => ({ i, idx: i.name.toLowerCase().indexOf(s) }))
      .filter((x) => x.idx >= 0 && !seen.has(x.i.name.toLowerCase()))
      .sort((a, b) => (a.idx === 0 ? 0 : 1) - (b.idx === 0 ? 0 : 1) || a.i.name.localeCompare(b.i.name, 'ru'))
      .slice(0, 24)
      .map((x) => x.i)
    // избранное наверх, дальше по алфавиту
    return [...fromMine, ...fromBase].sort(
      (a, b) => (favSet.has(b.id) ? 1 : 0) - (favSet.has(a.id) ? 1 : 0) || a.name.localeCompare(b.name, 'ru'),
    )
  }, [q, mine, baseAll, searching, favSet])

  const offReq = useRef(0)
  const offCtrl = useRef<AbortController | null>(null)
  const cancelOff = () => {
    offReq.current++
    offCtrl.current?.abort()
    offCtrl.current = null
  }
  useEffect(() => () => { offReq.current++; offCtrl.current?.abort() }, [])

  const runOff = async () => {
    const query = q.trim()
    if (!query) return
    cancelOff()
    const id = offReq.current
    const ctrl = new AbortController()
    offCtrl.current = ctrl
    setOffResults([])
    setOnline('loading')
    try {
      const res = await searchOff(query, ctrl.signal)
      if (id !== offReq.current || ctrl.signal.aborted) return
      offCtrl.current = null
      setOffResults(res)
      setOnline(res.length ? 'done' : 'empty')
    } catch {
      if (id !== offReq.current || ctrl.signal.aborted) return
      offCtrl.current = null
      setOnline('error')
    }
  }

  const changeQuery = (value: string) => {
    setQ(value)
    setOnline('idle')
    setOffResults([])
    cancelOff()
  }

  return (
    <div className="view">
      <header className="topbar">
        <div className="grow">
          <h1 className="topbar__title">Продукты</h1>
          <p className="topbar__sub">{byId.size} позиций · {mine.length} своих</p>
        </div>
        <button className="icon-btn" onClick={() => setManualOpen(true)} aria-label="Добавить вручную">
          <Icon.plus />
        </button>
        <button className="icon-btn" onClick={onOpenSettings} aria-label="Внешний вид">
          <Icon.gear />
        </button>
      </header>

      <div className="search">
        <Icon.search />
        <input
          value={q}
          onChange={(e) => changeQuery(e.target.value)}
          placeholder="Картошка, рис, творог…"
          aria-label="Поиск продукта"
          enterKeyHint="search"
          onKeyDown={(e) => { if (e.key === 'Enter') void runOff() }}
        />
        {q && (
          <button className="star" style={{ width: 44, height: 44 }} onClick={() => changeQuery('')} aria-label="Очистить">
            <Icon.close size={16} />
          </button>
        )}
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn--ghost btn--full" style={{ minHeight: 48 }} onClick={() => setScanOpen(true)}>
          <Icon.scan size={19} /> Сканировать
        </button>
        <button
          className="btn btn--ghost btn--full"
          style={{ minHeight: 48 }}
          onClick={() => {
            if (!q.trim()) { toast.push({ text: 'Сначала введите название продукта' }); return }
            void runOff()
          }}
          disabled={online === 'loading'}
        >
          {online === 'loading' ? 'Ищу…' : 'Найти онлайн'}
        </button>
      </div>

      {online === 'empty' && (
        <p className="muted" style={{ margin: 0 }}>В OpenFoodFacts ничего не нашлось — впишите КБЖУ вручную.</p>
      )}
      {online === 'error' && (
        <p className="error-text" style={{ margin: 0 }}>Нет связи с OpenFoodFacts. Проверьте интернет или впишите КБЖУ вручную.</p>
      )}

      {offResults.length > 0 && (
        <section className="glass card">
          <div className="row" style={{ marginBottom: 4 }}>
            <h2 className="h2 grow">Из OpenFoodFacts</h2>
            <span className="badge badge--off">проверь данные</span>
          </div>
          <p className="muted" style={{ margin: '0 0 6px', fontSize: 12.5 }}>
            Краудсорсинг: цифры разные. Выберите подходящий вариант.
          </p>
          <div className="list">
            {offResults.map((r, i) => (
              <ProductRow
                key={r.id}
                r={r}
                i={i}
                fav={isFav(r.id)}
                onPick={() => setPicked(r)}
                onFav={() => toggleFavorite(r.id)}
              />
            ))}
          </div>
          <button
            className="btn btn--ghost btn--full"
            style={{ minHeight: 46, marginTop: 10 }}
            onClick={() => setManualOpen(true)}
          >
            Ничего не подошло — введу сам
          </button>
        </section>
      )}

      {!searching && favList.length > 0 && (
        <section className="glass card">
          <h2 className="h2" style={{ marginBottom: 8 }}>Избранное</h2>
          <div className="list">
            {favList.map((r, i) => (
              <ProductRow
                key={r.id}
                r={r}
                i={i}
                fav
                onPick={() => setPicked(r)}
                onFav={() => toggleFavorite(r.id)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="glass card">
        <h2 className="h2" style={{ marginBottom: 8 }}>
          {searching ? 'Найдено' : 'Мои продукты'}
        </h2>
        {local.length === 0 ? (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            {searching
              ? 'Нет в офлайн-базе. Нажмите «В OpenFoodFacts» или добавьте вручную.'
              : 'Своих продуктов пока нет. Добавьте плюсом сверху или выберите из базового списка ниже.'}
          </p>
        ) : (
          <div className="list">
            {local.map((r, i) => (
              <ProductRow
                key={r.id}
                r={r}
                i={i}
                fav={isFav(r.id)}
                onPick={() => setPicked(r)}
                onFav={() => toggleFavorite(r.id)}
                right={r.source !== 'base' ? <span className="badge badge--mine">моё</span> : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* база — под спойлером: без поиска она не нужна на экране */}
      {!searching && (
        <section className="glass card">
          <button
            className="row"
            style={{ width: '100%', border: 0, background: 'transparent', color: 'inherit', padding: 0, minHeight: 44 }}
            onClick={() => { setBaseOpen((v) => !v); setBaseShown(60) }}
            aria-expanded={baseOpen}
          >
            <h2 className="h2 grow" style={{ textAlign: 'left' }}>База продуктов · {baseAll.length}</h2>
            <span className="chip">{baseOpen ? 'свернуть' : 'показать'}</span>
          </button>
          {baseOpen && (
            <div className="list" style={{ marginTop: 8 }}>
              {baseAll.slice(0, baseShown).map((r, i) => (
                <ProductRow
                  key={r.id}
                  r={r}
                  i={i}
                  fav={isFav(r.id)}
                  onPick={() => setPicked(r)}
                  onFav={() => toggleFavorite(r.id)}
                  animate={false}
                />
              ))}
              {baseShown < baseAll.length && (
                <button className="btn btn--ghost btn--full" style={{ minHeight: 44 }} onClick={() => setBaseShown((n) => n + 60)}>
                  Показать ещё
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {picked && (
        <ProductSheet
          ing={picked}
          onClose={() => setPicked(null)}
          onAdd={(ing, grams, save) => {
            if (save) toast.push({ text: `«${ing.name}» сохранён в базу` })
            onAddToDish(ing, grams)
            setPicked(null)
          }}
        />
      )}

      {manualOpen && <ManualSheet onClose={() => setManualOpen(false)} onAdd={(ing, g, save) => {
        addIngredient(ing)
        onAddToDish(ing, g)
        if (save) toast.push({ text: `«${ing.name}» сохранён в базу` })
        setManualOpen(false)
      }} />}

      {scanOpen && (
        <ScanSheet
          onClose={() => setScanOpen(false)}
          onFound={(list) => {
            cancelOff()
            setScanOpen(false)
            // несколько записей — показываем список, выбор за пользователем
            if (list.length === 1) setPicked(list[0])
            else { setOffResults(list); setOnline('done') }
          }}
          onManual={() => { setScanOpen(false); setManualOpen(true) }}
          toast={toast}
        />
      )}
    </div>
  )
}

/* =============== карточка продукта =============== */
function ProductSheet(p: {
  ing: Ingredient
  onClose: () => void
  onAdd: (i: Ingredient, grams: number, save: boolean) => void
}) {
  const { addIngredient, updateIngredient, byId } = useStore()
  const exists = byId.has(p.ing.id) && p.ing.source !== 'base'
  const [draft, setDraft] = useState<Ingredient>(p.ing)
  const [grams, setGrams] = useState(100)

  const set = <K extends keyof Ingredient>(k: K, v: Ingredient[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const numField = (k: 'kcal' | 'protein' | 'fat' | 'carbs' | 'fiber' | 'salt' | 'satFat') => (
    <NumField value={draft[k] ?? 0} label={LABELS[k]} onChange={(n) => set(k, n as never)} />
  )

  const preview = roundAll(scale(draft, grams))

  return (
    <Sheet
      title="Продукт"
      onClose={p.onClose}
      foot={
        <button
          className="btn btn--full"
          onClick={() => {
            // id стабилен: иначе повторное добавление базового продукта плодило копии и ломало суммирование
            const changed = JSON.stringify(draft) !== JSON.stringify(p.ing)
            // без правок не перезаписываем сохранённый продукт: берём его из базы как есть
            const saved = byId.get(p.ing.id)
            const ing: Ingredient =
              !changed && saved ? saved : { ...draft, unverified: false, created: Date.now() }
            if (changed) {
              if (exists || draft.source === 'base') updateIngredient(ing)
              else addIngredient(ing)
            } else if (!exists && draft.source !== 'base') addIngredient(ing)
            p.onAdd(ing, grams, exists || changed)
          }}
        >
          В блюдо
        </button>
      }
    >
      <div className="stack">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className={'badge ' + (draft.source === 'off' ? 'badge--off' : draft.source === 'manual' ? 'badge--mine' : 'badge--base')}>
            {draft.source === 'off' ? 'OpenFoodFacts · проверь' : draft.source === 'manual' ? 'моё' : 'офлайн-база'}
          </span>
          {draft.barcode && <span className="badge">{draft.barcode}</span>}
          {draft.brand && <span className="badge">{draft.brand}</span>}
        </div>

        {/* вес сверху: клавиатура открывается сразу и не закрывает поле */}
        <label className="field">
          <span className="label">Сколько грамм</span>
          <Stepper value={grams} onChange={setGrams} step={50} unit="г" ariaLabel="Сколько грамм" autoFocus />
        </label>

        <label className="field">
          <span className="label">Название</span>
          <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} />
        </label>

        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('kcal')}
          {numField('protein')}
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('fat')}
          {numField('carbs')}
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('fiber')}
          {numField('salt')}
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('satFat')}
          <div className="grow" />
        </div>

        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          Все значения — на 100 г нетто.
        </p>

        <Totals per100={null} total={preview} weight={grams} />
      </div>
    </Sheet>
  )
}

const LABELS = {
  kcal: 'Ккал',
  protein: 'Белки',
  fat: 'Жиры',
  carbs: 'Углеводы',
  fiber: 'Клетчатка',
  salt: 'Соль',
  satFat: 'Насыщ. жиры',
}

/* =============== ручной ввод =============== */
function ManualSheet(p: {
  onClose: () => void
  onAdd: (i: Ingredient, grams: number, save: boolean) => void
}) {
  const [draft, setDraft] = useState<Ingredient>({
    id: uid(), name: '', source: 'manual', kcal: 0, protein: 0, fat: 0, carbs: 0, created: Date.now(),
  })
  const [grams, setGrams] = useState(100)
  const [err, setErr] = useState('')

  const set = <K extends keyof Ingredient>(k: K, v: Ingredient[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const numField = (k: 'kcal' | 'protein' | 'fat' | 'carbs' | 'fiber' | 'salt' | 'satFat') => (
    <NumField value={draft[k] ?? 0} label={LABELS[k]} onChange={(n) => set(k, n as never)} />
  )

  return (
    <Sheet
      title="Свой продукт"
      onClose={p.onClose}
      foot={
        <div className="row" style={{ gap: 8 }}>
          <Stepper value={grams} onChange={setGrams} step={50} ariaLabel="Вес порции" />
          <button
            className="btn grow"
            onClick={() => {
              if (!draft.name.trim()) { setErr('Введите название'); return }
              setErr('')
              p.onAdd({ ...draft, name: draft.name.trim() }, grams, true)
            }}
          >
            В блюдо
          </button>
        </div>
      }
    >
      <div className="stack">
        <label className="field">
          <span className="label">Название</span>
          <input
            className={'input' + (err ? ' is-error' : '')}
            value={draft.name}
            placeholder="Например, бабушкины котлеты"
            onChange={(e) => set('name', e.target.value)}
            autoFocus
          />
          {err && <p className="error-text">{err}</p>}
        </label>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('kcal')}
          {numField('protein')}
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('fat')}
          {numField('carbs')}
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {numField('fiber')}
          {numField('salt')}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          На 100 г. Продукт сохранится в вашу базу и будет доступен в других рецептах.
        </p>
      </div>
    </Sheet>
  )
}

/* =============== сканер =============== */
function ScanSheet(p: {
  onClose: () => void
  onFound: (l: Ingredient[]) => void
  onManual: () => void
  toast: ToastApi
}) {
  const video = useRef<HTMLVideoElement | null>(null)
  const lookupCtrl = useRef<AbortController | null>(null)
  const [state, setState] = useState<'starting' | 'live' | 'error' | 'searching'>('starting')
  const [msg, setMsg] = useState('')
  const [code, setCode] = useState('')

  const runLookup = async (text: string, scanned = false) => {
    lookupCtrl.current?.abort()
    const ctrl = new AbortController()
    lookupCtrl.current = ctrl
    setState('searching')
    setMsg('Ищу ' + text + '…')
    try {
      const list = await lookupBarcode(text, ctrl.signal)
      if (ctrl.signal.aborted) return
      lookupCtrl.current = null
      if (list.length) p.onFound(list)
      else {
        if (scanned) setCode(text)
        setState('error')
        setMsg(scanned ? `Товара ${text} нет в OpenFoodFacts. Впишите КБЖУ вручную.` : 'Не найдено: ' + text)
      }
    } catch {
      if (ctrl.signal.aborted) return
      lookupCtrl.current = null
      setState('error')
      setMsg('Нет связи с OpenFoodFacts. Проверьте интернет или впишите КБЖУ вручную.')
    }
  }

/* п.10: в ландшафте ролик «ложится» и штрихкод не поймать — держим портрет, пока открыт сканер.
   lock() работает только в PWA/fullscreen; в Safari откатываемся на CSS-наклон (ниже) */
  useEffect(() => {
    const so = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined
    let active = true
    let locked = false
    const unlock = () => {
      if (!locked) return
      locked = false
      try { so?.unlock() } catch { /* ignore */ }
    }
    const req = so?.lock?.('portrait')
    if (req) {
      void req.then(() => {
        locked = true
        // лок мог разрешиться уже после закрытия сканера
        if (!active) unlock()
      }).catch(() => { /* нет поддержки/не fullscreen */ })
    }
    return () => { active = false; unlock() }
  }, [])

  useEffect(() => {
    let stop = () => {}
    let cancelled = false
    let controls: { stop: () => void } | null = null

    void (async () => {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      if (cancelled) return
      const reader = new BrowserMultiFormatReader(undefined, {
        delayBetweenScanAttempts: 120,
        delayBetweenScanSuccess: 500,
      })
      try {
        // environment — задняя камера; без constraints iPhone отдаёт фронтальную
        controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
          },
          video.current!,
          (result) => {
            if (!result || cancelled) return
            cancelled = true
            stop()
            void runLookup(result.getText(), true)
          },
        )
        stop = () => controls?.stop()
        if (cancelled) { stop(); return }
        setState('live')
      } catch {
        if (cancelled) return
        setState('error')
        setMsg('Камера недоступна. Нужен HTTPS и разрешение в настройках Safari.')
      }
    })()

    return () => { cancelled = true; stop(); lookupCtrl.current?.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Sheet
      title="Сканер"
      onClose={p.onClose}
      foot={
        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <input
              className="input grow"
              inputMode="numeric"
              placeholder="Штрихкод вручную"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <button
              className="btn"
              disabled={code.length < 8 || state === 'searching'}
              onClick={() => void runLookup(code)}
            >
              Найти
            </button>
          </div>
          <button className="btn btn--ghost btn--full" onClick={p.onManual}>Ввести КБЖУ вручную</button>
        </div>
      }
    >
      <div className="scan-stage">
        <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{
          position: 'absolute', inset: '22% 12%', border: '2px solid rgba(255,255,255,.85)',
          borderRadius: 16, boxShadow: '0 0 0 999px rgba(0,0,0,.28)',
        }} />
      </div>
      <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
        {state === 'starting' ? 'Включаю камеру…' : state === 'live' ? 'Наведите на штрихкод' : state === 'searching' ? msg : msg}
      </p>
    </Sheet>
  )
}
