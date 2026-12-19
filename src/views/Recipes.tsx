import { useMemo, useState } from 'react'
import { uid, useStore } from '../lib/store'
import { dishTotals, dishWeight, numText, one, parseNum, per100, perPortion, roundAll, scale, type Dish, type DishItem } from '../lib/calc'
import { Empty, Icon, NumField, Sheet, Stars, Stepper, Totals } from '../ui'
import type { ToastApi } from '../App'

export default function RecipesView(p: { toast: ToastApi; onOpenSettings: () => void }) {
  const { recipes, byId, updateRecipe, saveRecipe, restoreRecipe, removeRecipe } = useStore()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'new' | 'rating'>('new')
  const [open, setOpen] = useState<Dish | null>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const found = recipes.filter(
      (r) => !s || r.name.toLowerCase().includes(s) || r.notes.toLowerCase().includes(s),
    )
    return [...found].sort((a, b) =>
      sort === 'rating' ? b.rating - a.rating || b.updated - a.updated : b.updated - a.updated,
    )
  }, [recipes, q, sort])

  return (
    <>
      <header className="topbar">
        <div className="grow">
          <h1 className="topbar__title">Рецепты</h1>
          <p className="topbar__sub">{recipes.length} сохранено</p>
        </div>
        <button className="icon-btn" onClick={p.onOpenSettings} aria-label="Внешний вид">
          <Icon.gear />
        </button>
      </header>

      <div className="view" style={{ paddingTop: 0 }}>
        <div className="search">
          <Icon.search />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по названию и заметкам"
            aria-label="Поиск рецепта"
          />
        </div>

        <div className="segmented" role="group" aria-label="Сортировка">
          <button aria-pressed={sort === 'new'} onClick={() => setSort('new')}>Сначала новые</button>
          <button aria-pressed={sort === 'rating'} onClick={() => setSort('rating')}>По оценке</button>
        </div>

        {list.length === 0 ? (
          <Empty
            title={recipes.length ? 'Ничего не нашлось' : 'Книга пока пуста'}
            text={
              recipes.length
                ? 'Попробуйте другое слово.'
                : 'Соберите блюдо во второй вкладке и нажмите «Объединить в блюдо» — оно появится здесь.'
            }
            icon={<Icon.book size={34} />}
          />
        ) : (
          <div className="stack">
            {list.map((r, i) => {
              const byIdMap = byId
              const total = dishTotals(r.items, byIdMap)
              const w = dishWeight(r, r.items)
              const p100 = per100(total, w)
              return (
                <button
                  key={r.id}
                  className="recipe"
                  style={{ ['--i' as string]: i }}
                  onClick={() => setOpen(r)}
                >
                  <div className="recipe__head">
                    <div className="grow">
                      <div className="recipe__name">{r.name || 'Без названия'}</div>
                      <div className="item__meta" style={{ marginTop: 3 }}>
                        {r.items.length} ингр. · {Math.round(w)} г · {Math.round(total.kcal)} ккал
                        {p100 ? ` · ${Math.round(p100.kcal)}/100 г` : ''}
                      </div>
                    </div>
                    <span className="recipe__date">{fmtDate(r.updated)}</span>
                  </div>
                  <div className="row" style={{ marginTop: 8, gap: 4 }}>
                    <Stars value={r.rating} size={17} />
                  </div>
                  {r.notes && <div className="recipe__notes">{r.notes}</div>}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {open && (
        <RecipeSheet
          dish={open}
          onClose={() => setOpen(null)}
           onRate={(rating) => {
            updateRecipe({ ...open, rating, updated: open.updated })
            setOpen({ ...open, rating })
          }}
          onSave={(patch, asNew) => {
            if (asNew) {
              saveRecipe({ ...open, ...patch, id: uid(), created: Date.now(), updated: Date.now(), rating: 0 })
              p.toast.push({ text: 'Сохранено как новый рецепт' })
            } else {
              updateRecipe({ ...open, ...patch, updated: Date.now() })
              p.toast.push({ text: 'Рецепт обновлён' })
            }
            setOpen(null)
          }}
          onDelete={() => {
            if (!confirm(`Удалить рецепт «${open.name || 'Без названия'}»?`)) return
            const gone = open
            removeRecipe(gone.id)
            p.toast.push({
              text: `«${gone.name}» удалён`,
              action: { label: 'Вернуть', run: () => restoreRecipe(gone) },
            })
            setOpen(null)
          }}
        />
      )}
    </>
  )
}

function RecipeSheet(p: {
  dish: Dish
  onClose: () => void
  onRate: (v: 1 | 2 | 3 | 4 | 5) => void
  onSave: (patch: Partial<Dish>, asNew: boolean) => void
  onDelete: () => void
}) {
  const { byId } = useStore()
  const [name, setName] = useState(p.dish.name)
  const [notes, setNotes] = useState(p.dish.notes)
  const [weight, setWeight] = useState(p.dish.weightOverride)
  const [portions, setPortions] = useState(p.dish.portions)
  const [items, setItems] = useState<DishItem[]>(p.dish.items)
  const [askGrams, setAskGrams] = useState('')

  const total = roundAll(dishTotals(items, byId))
  const w = weight && weight > 0 ? weight : dishWeight({ ...p.dish, items }, items)
  const p100 = per100(total, w)
  const portion = perPortion(total, portions)
  const asked = parseNum(askGrams)
  const slice = p100 && Number.isFinite(asked) && asked > 0 ? scale(p100, asked) : null
  const changed = JSON.stringify(items) !== JSON.stringify(p.dish.items)
  const patch = { name: name.trim() || 'Без названия', notes, weightOverride: weight, portions, items }

  return (
    <Sheet
      title="Рецепт"
      onClose={p.onClose}
      foot={
        <div className="stack" style={{ gap: 8 }}>
          <button className="btn btn--full" onClick={() => p.onSave(patch, false)}>
            Сохранить изменения
          </button>
          <button className="btn btn--ghost btn--full" style={{ minHeight: 46 }} onClick={() => p.onSave(patch, true)}>
            Сохранить как новый
          </button>
          <button className="btn btn--danger btn--full" style={{ minHeight: 46 }} onClick={p.onDelete}>
            <Icon.trash size={17} /> Удалить рецепт
          </button>
        </div>
      }
    >
      <div className="stack">
        <label className="field">
          <span className="label">Название</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <div>
          <span className="label">Оценка</span>
          <Stars value={p.dish.rating} onChange={p.onRate} />
        </div>

        <Totals per100={p100} total={total} weight={w} />

        <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
          <label className="field grow">
            <span className="label">Итоговый вес</span>
            <NumField
              value={weight ?? 0}
              placeholder={String(Math.round(dishWeight({ ...p.dish, items }, items)))}
              ariaLabel="Итоговый вес"
              onChange={(n) => setWeight(n > 0 ? n : undefined)}
            />
          </label>
          <label className="field" style={{ width: 110 }}>
            <span className="label">Порций</span>
            <NumField value={portions} ariaLabel="Порций" onChange={(n) => setPortions(n >= 1 ? Math.round(n) : 1)} />
          </label>
        </div>

        {portions > 1 && portion && (
          <div>
            <span className="label">Одна порция · {Math.round(w / portions)} г</span>
            <div className="totals__grid">
              <div className="totals__cell"><b>{Math.round(portion.kcal)}</b><span>ККАЛ</span></div>
              <div className="totals__cell"><b style={{ color: 'var(--p)' }}>{one(portion.protein)}</b><span>БЕЛКИ</span></div>
              <div className="totals__cell"><b style={{ color: 'var(--f)' }}>{one(portion.fat)}</b><span>ЖИРЫ</span></div>
              <div className="totals__cell"><b style={{ color: 'var(--c)' }}>{one(portion.carbs)}</b><span>УГЛЕВ.</span></div>
            </div>
          </div>
        )}

        <div>
          <span className="label">Сколько грамм взвесили</span>
          <input
            className="input input--num"
            inputMode="decimal"
            placeholder="Например, 75"
            value={askGrams}
            onChange={(e) => setAskGrams(e.target.value)}
          />
          {slice && (
            <div className="totals" style={{ marginTop: 10 }}>
              <div className="totals__hero"><b>{Math.round(slice.kcal)}</b><span>ккал в {numText(asked)} г</span></div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="chip chip--p">Б {one(slice.protein)}</span>
                <span className="chip chip--f">Ж {one(slice.fat)}</span>
                <span className="chip chip--c">У {one(slice.carbs)}</span>
              </div>
            </div>
          )}
        </div>

        <div>
          <span className="label">Состав{changed ? ' · изменён' : ''}</span>
          <div className="list">
            {items.map((it, i) => {
              const ing = byId.get(it.ingredientId)
              if (!ing) return null
              return (
                <div className="item" key={it.ingredientId + i} style={{ ['--i' as string]: i }}>
                  <div className="grow">
                    <div className="item__name">{ing.name}</div>
                    <div className="item__meta">{Math.round(ing.kcal)} ккал/100 г</div>
                  </div>
                  <Stepper
                    value={it.grams}
                    step={50}
                    ariaLabel={`Вес: ${ing.name}`}
                    onChange={(g) =>
                       setItems((list) => list.map((x, j) => {
                         if (j !== i) return x
                         const next = { ...x, grams: g }
                         if (g !== x.grams) delete next.cookedGrams
                         return next
                       }))
                    }
                  />
                </div>
              )
            })}
          </div>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
            Поменяйте граммовки — КБЖУ на 100 г и на порцию пересчитаются.
          </p>
        </div>

        <label className="field">
          <span className="label">Заметки</span>
          <textarea
            className="input"
            value={notes}
            placeholder="Как готовили, что изменить в следующий раз"
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </div>
    </Sheet>
  )
}

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
export function fmtDate(ts: number) {
  const d = new Date(ts)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
