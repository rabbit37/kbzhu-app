import { useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import {
  cookedWeight, dishTotals, dishWeight, one, per100, perPortion,
  rawWeight, roundAll, yieldFactor, type DishItem,
} from '../lib/calc'
import { Empty, Icon, NumField, Sheet, Stepper, SwipeRow, Totals } from '../ui'
import type { ToastApi } from '../App'

export default function DishView(p: { toast: ToastApi; onOpenSettings: () => void }) {
  const {
    dishes, activeDish, activeDishId, byId, selectDish, newDishDraft, patchDish, removeDish, restoreDish, saveRecipe,
  } = useStore()

  const [mergeOpen, setMergeOpen] = useState(false)
  const [cooking, setCooking] = useState(false)

  const dish = activeDish
  const items = dish?.items ?? []
  const dishesRef = useRef(dishes)
  dishesRef.current = dishes
  const total = useMemo(() => dishTotals(items, byId), [items, byId])

  if (!dish) return null

  const raw = rawWeight(items)
  const cooked = cookedWeight(items)
  const weight = dishWeight(dish, items)
  const yieldPct = yieldFactor(items)
  const p100 = per100(total, weight)
  const portion = perPortion(total, dish.portions)

  const setItem = (idx: number, patch: Partial<DishItem>) =>
    patchDish(dish.id, {
      items: items.map((it, i) => {
        if (i !== idx) return it
        const next = { ...it, ...patch }
        if ('grams' in patch && patch.grams !== it.grams) delete next.cookedGrams
        return next
      }),
    })

  const delItem = (idx: number) => {
    const gone = items[idx]
    const ing = byId.get(gone.ingredientId)
    patchDish(dish.id, { items: items.filter((_, i) => i !== idx) })
    p.toast.push({
      text: `Убрано: ${ing?.name ?? 'ингредиент'}`,
      action: {
        label: 'Вернуть',
        run: () => {
          const cur = dishesRef.current.find((d) => d.id === dish.id)?.items ?? []
          if (cur.some((it) => it.ingredientId === gone.ingredientId)) return
          const next = [...cur]
          next.splice(Math.min(idx, next.length), 0, gone)
          patchDish(dish.id, { items: next })
        },
      },
    })
  }

  return (
    <>
      <header className="topbar">
        <div className="grow">
          <h1 className="topbar__title">Блюдо</h1>
          <p className="topbar__sub">
            {items.length} ингр. · {Math.round(weight)} г
            {yieldPct ? ` · уварка ${yieldPct}%` : ''}
          </p>
        </div>
        <button className="icon-btn" onClick={p.onOpenSettings} aria-label="Внешний вид">
          <Icon.gear />
        </button>
      </header>

      <div className="view" style={{ paddingTop: 0 }}>
        {/* вкладки блюд — внутри второй вкладки, как просили */}
        <div className="segmented" role="tablist" aria-label="Блюда">
          {dishes.map((d) => (
            <div key={d.id} className={'dt' + (d.id === activeDishId ? ' is-on' : '')}>
              <button role="tab" aria-pressed={d.id === activeDishId} onClick={() => selectDish(d.id)}>
                {d.name || 'Без названия'}
              </button>
              {d.id === activeDishId && dishes.length > 1 && (
                <button
                  className="dt__x"
                  aria-label={`Удалить «${d.name || 'блюдо'}»`}
                  onClick={() => {
                    if (!confirm(`Удалить «${d.name || 'Без названия'}»?`)) return
                    const previousActiveDishId = activeDishId
                    const fallbackDraftId = removeDish(d.id)
                    p.toast.push({
                      text: 'Блюдо удалено',
                      action: { label: 'Вернуть', run: () => restoreDish(d, fallbackDraftId, previousActiveDishId) },
                    })
                  }}
                >
                  <Icon.close size={14} />
                </button>
              )}
            </div>
          ))}
          <button className="dt__add" onClick={newDishDraft} aria-label="Новое блюдо">
            <Icon.plus size={16} />
          </button>
        </div>

        <section className="glass card">
          <input
            className="input"
            style={{ border: 0, background: 'transparent', boxShadow: 'none', padding: 0, height: 34, fontSize: 20, fontWeight: 750, letterSpacing: '-.02em' }}
            value={dish.name}
            aria-label="Название блюда"
            onChange={(e) => patchDish(dish.id, { name: e.target.value })}
          />

          {items.length === 0 ? (
            <Empty
              title="Пока пусто"
              text="Откройте «Продукты», найдите или отсканируйте ингредиент — он добавится сюда."
              icon={<Icon.dish size={34} />}
            />
          ) : (
            <div className="list" style={{ marginTop: 4 }}>
              {items.map((it, i) => {
                const ing = byId.get(it.ingredientId)
                if (!ing) return null
                return (
                  <SwipeRow key={it.ingredientId + i} onDelete={() => delItem(i)}>
                    <div className="item" style={{ paddingLeft: 4, paddingRight: 4, ['--i' as string]: i }}>
                      <div className="grow">
                        <div className="item__name">{ing.name}</div>
                        <div className="item__meta">
                          {Math.round(ing.kcal)} ккал/100 г
                          {it.cookedGrams != null ? ` · после ${it.cookedGrams} г` : ''}
                        </div>
                      </div>
                      <Stepper
                        value={it.grams}
                        onChange={(g) => setItem(i, { grams: g })}
                        step={50}
                        ariaLabel={`Вес: ${ing.name}`}
                      />
                    </div>
                    <label className="row" style={{ padding: '0 4px 8px', gap: 8 }}>
                      <span className="label" style={{ margin: 0, flex: 1 }}>После готовки, г</span>
                      <input
                        className="input input--num"
                        style={{ width: 110, minHeight: 44 }}
                        inputMode="decimal"
                        type="number"
                        min="0"
                        aria-label={`Вес после готовки: ${ing.name}`}
                        placeholder={`как сырое (${it.grams})`}
                        value={it.cookedGrams ?? ''}
                        onChange={(e) => {
                          const value = e.target.value === '' ? undefined : Number(e.target.value)
                          if (value === undefined || (Number.isFinite(value) && value >= 0)) setItem(i, { cookedGrams: value })
                        }}
                      />
                    </label>
                  </SwipeRow>
                )
              })}
            </div>
          )}
        </section>

        {items.length > 0 && (
          <>
            <section className="glass card">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                <h2 className="h2">Вес и готовка</h2>
                <span className="badge">{Math.round(raw)} г до</span>
              </div>

              <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
                <label className="field grow">
                  <span className="label">Итоговый вес блюда</span>
                  <NumField value={dish.weightOverride ?? 0} onChange={(n) => patchDish(dish.id, { weightOverride: n > 0 ? n : undefined })} placeholder={String(Math.round(cooked))} ariaLabel="Итоговый вес блюда" />
                </label>
                <span className="stepper__unit" style={{ paddingBottom: 15, fontSize: 13 }}>г</span>
              </div>

              <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
                Пусто — берётся расчётный вес {Math.round(cooked)} г
                {yieldPct ? ` (уварка ${yieldPct}%)` : ''}. Укажите «после» в продукте, чтобы посчитать точнее.
              </p>

              <hr className="divider" style={{ margin: '14px 0' }} />

              <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
                <label className="field grow">
                  <span className="label">Порций</span>
                  <NumField value={dish.portions} ariaLabel="Порций" onChange={(n) => patchDish(dish.id, { portions: n >= 1 ? Math.round(n) : 1 })} />
                </label>
                <div className="grow">
                  <span className="label">Вес порции</span>
                  <div className="totals" style={{ padding: '10px 12px' }}>
                    <b style={{ fontSize: 17, fontVariantNumeric: 'tabular-nums' }}>
                      {Math.round(weight / (dish.portions || 1))} г
                    </b>
                  </div>
                </div>
              </div>
            </section>

            <Totals per100={p100} total={total} weight={weight} />

            {portion && dish.portions > 1 && (
              <section className="glass card">
                <h2 className="h2" style={{ marginBottom: 8 }}>
                  Одна порция · {Math.round(weight / dish.portions)} г
                </h2>
                <div className="totals__grid">
                  <div className="totals__cell"><b>{Math.round(portion.kcal)}</b><span>ККАЛ</span></div>
                  <div className="totals__cell"><b style={{ color: 'var(--p)' }}>{one(portion.protein)}</b><span>БЕЛКИ</span></div>
                  <div className="totals__cell"><b style={{ color: 'var(--f)' }}>{one(portion.fat)}</b><span>ЖИРЫ</span></div>
                  <div className="totals__cell"><b style={{ color: 'var(--c)' }}>{one(portion.carbs)}</b><span>УГЛЕВ.</span></div>
                </div>
              </section>
            )}

            <button className="btn btn--full" onClick={() => setMergeOpen(true)}>
              Объединить в блюдо
            </button>
          </>
        )}

        <button
          className="btn btn--ghost btn--full"
          style={{ minHeight: 48 }}
          onClick={() => {
            if (!confirm(`Удалить «${dish.name || 'Без названия'}»?`)) return
            const previousActiveDishId = activeDishId
            const fallbackDraftId = removeDish(dish.id)
            p.toast.push({
              text: 'Блюдо удалено',
              action: { label: 'Вернуть', run: () => restoreDish(dish, fallbackDraftId, previousActiveDishId) },
            })
          }}
        >
          <Icon.trash size={17} /> Удалить блюдо
        </button>
      </div>

      {mergeOpen && (
        <MergeSheet
          onClose={() => setMergeOpen(false)}
          onConfirm={(rating, notes) => {
            const ready = {
              ...dish,
              draft: false,
              items: items.map((it) => ({ ...it })),
              weightOverride: dish.weightOverride,
              rating,
              notes,
              updated: Date.now(),
            }
            saveRecipe(ready)
            patchDish(dish.id, { items: [], weightOverride: undefined, name: 'Новое блюдо', portions: 1 })
            setMergeOpen(false)
            setCooking(true)
            setTimeout(() => {
              setCooking(false)
              p.toast.push({ text: `«${ready.name}» сохранено в рецепты` })
            }, 1250)
          }}
        />
      )}

      {cooking && (
        <div className="ring" role="status" aria-live="polite">
          <div className="ring__inner">
            <svg width="112" height="112" viewBox="0 0 112 112">
              <circle className="ring__track" cx="56" cy="56" r="46" fill="none" strokeWidth="6" />
              <circle
                className="ring__bar" cx="56" cy="56" r="46" fill="none" strokeWidth="6"
                transform="rotate(-90 56 56)"
              />
              <path className="ring__check" d="M38 57l13 13 26-29" fill="none" strokeWidth="5" />
            </svg>
            <div className="ring__label">Блюдо готово</div>
          </div>
        </div>
      )}
    </>
  )
}

/* ---------- шторка объединения ---------- */
function MergeSheet(p: {
  onClose: () => void
  onConfirm: (rating: 0 | 1 | 2 | 3 | 4 | 5, notes: string) => void
}) {
  const { activeDish, byId } = useStore()
  const [notes, setNotes] = useState('')
  const dish = activeDish
  if (!dish) return null

  const total = roundAll(dishTotals(dish.items, byId))
  const weight = dishWeight(dish, dish.items)

  return (
    <Sheet
      title="Объединить в блюдо"
      onClose={p.onClose}
      foot={
        <div className="stack" style={{ gap: 8 }}>
          <button className="btn btn--full" onClick={() => p.onConfirm(0, notes)}>
            Сохранить в рецепты
          </button>
          <p className="muted" style={{ margin: 0, fontSize: 11.5, textAlign: 'center' }}>
            Оценку поставите потом — в «Рецептах»
          </p>
        </div>
      }
    >
      <div className="stack">
        <div className="totals">
          <div className="totals__hero"><b>{Math.round(total.kcal)}</b><span>ккал всего</span></div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip">{Math.round(weight)} г</span>
            <span className="chip chip--p">Б {one(total.protein)}</span>
            <span className="chip chip--f">Ж {one(total.fat)}</span>
            <span className="chip chip--c">У {one(total.carbs)}</span>
            <span className="chip">{dish.portions} порц.</span>
          </div>
        </div>
        <label className="field">
          <span className="label">Заметка</span>
          <textarea
            className="input"
            placeholder="Что получилось, сколько соли, что поменять…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </div>
    </Sheet>
  )
}
