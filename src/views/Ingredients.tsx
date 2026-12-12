import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { numText, parseNum, roundAll, type Ingredient } from '../lib/calc'
import { searchBase } from '../lib/base'
import { lookupBarcode, searchOff } from '../lib/off'
import { uid, useStore } from '../lib/store'
import { Icon, Sheet, Stepper, Totals } from '../ui'
import type { ToastApi } from '../App'
import { scale } from '../lib/calc'

type Props = {
  toast: ToastApi
  onAddToDish: (ing: Ingredient, grams: number) => void
  onOpenSettings: () => void
}

/** строка продукта: слева название, справа — звёздочка «в избранное» */
function ProductRow({ r, i, fav, onPick, onFav, right }: {
  r: Ingredient
  i: number
  fav: boolean
  onPick: () => void
  onFav: () => void
  right?: ReactNode
}) {
  return (
    <div className="item-row" style={{ ['--i' as string]: i }}>
      <button
        className="item"
        style={{ border: 0, textAlign: 'left', background: 'transparent', color: 'inherit' }}
        onClick={onPick}
      >
        <div className="grow">
          <div className="item__name">{r.name}</div>
          <div className="item__meta">
            {r.brand ? r.brand + ' · ' : ''}
            {Math.round(r.kcal)} ккал · Б {r.protein} · Ж {r.fat} · У {r.carbs}
          </div>
        </div>
        {right}
      </button>
      <button
        className={'star' + (fav ? ' is-on' : '')}
        style={{ width: 40, height: 40, flex: '0 0 auto' }}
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
  const { ingredients, byId, favorites, toggleFavorite } = useStore()
  const [q, setQ] = useState('')
  const [online, setOnline] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [offResults, setOffResults] = useState<Ingredient[]>([])
  const [picked, setPicked] = useState<Ingredient | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [baseOpen, setBaseOpen] = useState(false)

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
    () => searchBase('', 500).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [],
  )
  const searching = !!q.trim()
  const local = useMemo(() => {
    if (!searching) return mine
    const s = q.trim().toLowerCase()
    const fromMine = mine.filter((i) => i.name.toLowerCase().includes(s))
    const seen = new Set(fromMine.map((i) => i.name.toLowerCase()))
    const fromBase = searchBase(q, 24).filter((i) => !seen.has(i.name.toLowerCase()))
    // избранное наверх, дальше по алфавиту
    return [...fromMine, ...fromBase].sort(
      (a, b) => (favSet.has(b.id) ? 1 : 0) - (favSet.has(a.id) ? 1 : 0) || a.name.localeCompare(b.name, 'ru'),
    )
  }, [q, mine, searching, favSet])

  const runOff = async () => {
    if (!q.trim()) return
    setOnline('loading')
    const res = await searchOff(q)
    setOffResults(res)
    setOnline(res.length ? 'done' : 'error')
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
          onChange={(e) => { setQ(e.target.value); setOnline('idle') }}
          placeholder="Картошка, рис, творог…"
          aria-label="Поиск продукта"
          enterKeyHint="search"
          onKeyDown={(e) => { if (e.key === 'Enter') void runOff() }}
        />
        {q && (
          <button className="star" style={{ width: 32, height: 32 }} onClick={() => { setQ(''); setOnline('idle') }} aria-label="Очистить">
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

      {online === 'error' && (
        <p className="error-text" style={{ margin: 0 }}>Ничего не нашлось или нет сети — введите вручную.</p>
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
                right={<span className="chip">выбрать</span>}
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
            style={{ width: '100%', border: 0, background: 'transparent', color: 'inherit', padding: 0, minHeight: 32 }}
            onClick={() => setBaseOpen((v) => !v)}
            aria-expanded={baseOpen}
          >
            <h2 className="h2 grow" style={{ textAlign: 'left' }}>База продуктов · {baseAll.length}</h2>
            <span className="chip">{baseOpen ? 'свернуть' : 'показать'}</span>
          </button>
          {baseOpen && (
            <div className="list" style={{ marginTop: 8 }}>
              {baseAll.map((r, i) => (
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
        onAddToDish(ing, g)
        if (save) toast.push({ text: `«${ing.name}» сохранён в базу` })
        setManualOpen(false)
      }} />}

      {scanOpen && (
        <ScanSheet
          onClose={() => setScanOpen(false)}
          onFound={(list) => {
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
    <label className="field grow">
      <span className="label">{LABELS[k]}</span>
      <input
        className="input input--num"
        inputMode="decimal"
        value={numText(draft[k])}
        onChange={(e) => {
          const n = parseNum(e.target.value)
          set(k, (Number.isFinite(n) && n >= 0 ? n : 0) as never)
        }}
      />
    </label>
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
            const ing: Ingredient = { ...draft, unverified: false, created: Date.now() }
            const changed = JSON.stringify(draft) !== JSON.stringify(p.ing)
            if (exists || changed) updateIngredient(ing)
            else if (draft.source !== 'base') addIngredient(ing)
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
    <label className="field grow">
      <span className="label">{LABELS[k]}</span>
      <input
        className="input input--num"
        inputMode="decimal"
        value={numText(draft[k])}
        onChange={(e) => {
          const n = parseNum(e.target.value)
          set(k, (Number.isFinite(n) && n >= 0 ? n : 0) as never)
        }}
      />
    </label>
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
  const [state, setState] = useState<'starting' | 'live' | 'error' | 'searching'>('starting')
  const [msg, setMsg] = useState('')
  const [code, setCode] = useState('')

  useEffect(() => {
    let stop = () => {}
    let cancelled = false

    void (async () => {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      if (cancelled) return
      const reader = new BrowserMultiFormatReader(undefined, {
        delayBetweenScanAttempts: 120,
        delayBetweenScanSuccess: 500,
      })
      try {
        // environment — задняя камера; без constraints iPhone отдаёт фронтальную
        const controls = await reader.decodeFromConstraints(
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
            controls.stop()
            stop = () => controls.stop()
            const text = result.getText()
            setState('searching')
            setMsg('Ищу ' + text + '…')
            void lookupBarcode(text).then((list) => {
              if (list.length) p.onFound(list)
              else {
                setCode(text)
                setState('error')
                setMsg(`Товара ${text} нет в OpenFoodFacts. Впишите КБЖУ вручную.`)
              }
            })
          },
        )
        stop = () => controls.stop()
        if (!cancelled) setState('live')
      } catch {
        setState('error')
        setMsg('Камера недоступна. Нужен HTTPS и разрешение в настройках Safari.')
      }
    })()

    return () => { cancelled = true; stop() }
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
              disabled={code.length < 8}
              onClick={async () => {
                setState('searching')
                setMsg('Ищу ' + code + '…')
                const list = await lookupBarcode(code)
                if (list.length) p.onFound(list)
                else { setState('error'); setMsg('Не найдено: ' + code) }
              }}
            >
              Найти
            </button>
          </div>
          <button className="btn btn--ghost btn--full" onClick={p.onManual}>Ввести КБЖУ вручную</button>
        </div>
      }
    >
      <div style={{ borderRadius: 18, overflow: 'hidden', background: '#000', aspectRatio: '3 / 4', position: 'relative' }}>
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
