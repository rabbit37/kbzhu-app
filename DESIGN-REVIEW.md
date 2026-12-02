# Ревью iOS-стиля: стекло, контраст, ритм

Файлы: `styles.css` (692 стр.), `index.html`. Все контрасты измерены WCAG-формулой
на реальных составных фонах (стекло поверх градиента + радиальных тинтов), не на «чистом белом».
Порог: текст 4.5:1, иконки/графика 3:1.

---

## P0 — стекло и «дорогой» вид

### 1. Границы невидимы → всё выглядит плоско
`styles.css:8` → `--glass-border: rgba(255,255,255,0.9)`
Белая рамка на карточке #FAFBFD даёт **1.04:1** — не видна. Поэтому `.input`, `.chip`,
`.nutri`, `.stepper button`, `.icon-btn`, `.mini-btn`, `.badge`, `.dish-tab` выглядят пятнами.

```css
/* :root */
--glass-border: rgba(20, 24, 34, 0.12);
--glass-hi: rgba(255, 255, 255, 0.9);
```
```css
/* [data-theme="dark"] и [data-theme="auto"] в media */
--glass-border: rgba(255, 255, 255, 0.14);
```
Рамка станет 1.29:1 — этого достаточно для волосяной линии.

### 2. Поле неотличимо от карточки (нет глубины)
`styles.css:6` → `--glass-2: rgba(255,255,255,0.5)` — внутри карточки **1.02:1**.

```css
--glass-2: rgba(255, 255, 255, 0.55);
--glass-inset: inset 0 1px 2px rgba(20, 24, 34, 0.06);
```
```css
.input, .select, .chip, .stepper button, .icon-btn, .mini-btn,
.nutri, .badge, .dish-tab { box-shadow: var(--glass-inset); }
```
```css
/* тёмная тема */
--glass-inset: inset 0 1px 0 rgba(255, 255, 255, 0.07);
```

### 3. Мутный серый — двойной backdrop-filter
`backdrop-filter` стоит на 8 элементах: `.topbar:139`, `.glass:175`, `.btn-secondary:235`,
`.icon-btn:266`, `.input:282`, `.select:282`, `.btn-glass:249`, `.tabbar__inner:581`.
Вложенные блюры (поле внутри стекла, кнопка внутри стекла) на iPhone дают мыло.

```css
/* удалить из .btn-secondary, .icon-btn, .input, .select */
.btn-secondary, .icon-btn, .input, .select {
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
/* оставить только на .glass, .tabbar__inner, .topbar, .btn-glass, .cook-overlay */
```

### 4. Стекло слишком плотное — не читается как стекло
`styles.css:5` → `--glass: rgba(255,255,255,0.74)` даёт #FAFBFD при фоне #EDEFF4 → **1.11:1**.
Прозрачность есть, эффекта нет.

```css
--glass: rgba(255, 255, 255, 0.62);
--shadow: 0 1px 2px rgba(20, 22, 28, 0.06),
          0 14px 36px rgba(20, 22, 28, 0.10),
          inset 0 1px 0 rgba(255, 255, 255, 0.75);
```
```css
[data-theme="dark"], [data-theme="auto"] { --glass: rgba(38, 38, 44, 0.62); }
```

### 5. Блик `.glass::after` в светлой теме мёртвый
`styles.css:179-188` — белый градиент на белой карточке.

```css
.glass::after {
  background: linear-gradient(90deg, transparent, var(--glass-hi), transparent);
  opacity: 0;
}
[data-theme="dark"] .glass::after { opacity: 0.28; }
@media (prefers-color-scheme: dark) { [data-theme="auto"] .glass::after { opacity: 0.28; } }
```

### 6. Таб-бар и `.btn-glass` — усилить «liquid glass»
`styles.css:571-582` и `:240-250`

```css
.tabbar__inner {
  border: 1px solid var(--glass-border);
  background: linear-gradient(180deg, rgba(255,255,255,0.72), rgba(255,255,255,0.42));
  box-shadow: 0 1px 0 rgba(255,255,255,0.9) inset,
              0 -1px 0 rgba(20,24,34,0.04) inset,
              0 12px 34px rgba(20,22,28,0.14);
}
[data-theme="dark"] .tabbar__inner {
  background: linear-gradient(180deg, rgba(58,58,66,0.72), rgba(32,32,38,0.62));
  box-shadow: 0 1px 0 rgba(255,255,255,0.10) inset, 0 12px 34px rgba(0,0,0,0.6);
}
```
```css
.btn-glass {
  background: rgba(10, 14, 20, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 4px 14px rgba(0,0,0,0.22);
}
```

---

## P0 — контраст (все ниже 4.5:1)

| Селектор | Токен | Измерено | Замена | Станет |
|---|---|---|---|---|
| `.hint:201`, `.ingredient__meta:483`, `.diary-date:512`, `.nutri span:369`, `.diary-details summary:517`, `.empty:500`, `.tab:593` | `--text-3` `#85858f` | **3.50:1** | `#6E6E78` | **4.83:1** |
| то же в тёмной | `--text-3` `#82828c` | **4.15 / 3.85** | `#9A9AA6` | **5.75 / 5.27** |
| `.btn-primary:224`, `.dish-tab.is-active:457`, `.badge.is-ok:436`, `.tab[aria-selected]:600` | `--accent` `#007aff` / `--accent-2` `#3d9bff` | белый на градиенте **2.86–4.02** | `#0A63C9` / `#1470D8` | **5.77 / 4.84** |
| `.badge.is-danger:435`, `.hint.error:202`, `.mini-btn.is-danger:497` | `--danger` `#d1382c` | **3.96** на soft | `#C0302A` | **4.62** |
| `.badge.is-warn:434` | `--warn` `#a05a00` | **4.29** | `#8A5200` | **5.17** |
| `.star.is-on:544` | `#f5a623` | **1.96** (нужно 3:1) | `#C77800` | **3.29** |
| `.btn-glass:244` | `rgba(255,255,255,.24)` | **2.08** на светлом кадре | `rgba(10,14,20,.55)` | **4.94** |
| `.btn-glass-danger:253` | `rgba(255,90,78,.8)` | **4.18** | `rgba(196,44,34,.9)` | **6.27** |
| `.btn:disabled:222` | `opacity:.45` | **1.63** | см. ниже | **4.66** |
| `.cook-overlay:611` | `rgba(10,12,16,.5)` | **4.11** | `rgba(10,12,16,.62)` | **5.73** |

```css
/* :root */
--text-3: #6E6E78;
--accent: #0A63C9;
--accent-2: #1470D8;
--danger: #C0302A;
--warn: #8A5200;
```
```css
/* тёмная тема */
--text-3: #9A9AA6;
--accent: #409CFF;        /* текст/иконки на тёмном: 5.7:1 */
--accent-fill: #66B2FF;   /* заливка кнопки */
--on-accent: #06121F;     /* тёмный текст на светлой заливке: 8.2:1 */
```
```css
.btn:disabled {
  opacity: 1;
  background: rgba(20, 24, 34, 0.08);
  color: #66666F;
  box-shadow: none;
}
[data-theme="dark"] .btn:disabled { background: rgba(255,255,255,0.08); color: #9A9AA6; }
```
```css
.star.is-on { color: #C77800; }
.btn-glass { background: rgba(10, 14, 20, 0.55); }
.btn-glass-danger { background: rgba(196, 44, 34, 0.9); }
.cook-overlay { background: rgba(10, 12, 16, 0.62); }
```
```css
/* .btn-primary: не белый текст на голубом, а светлая заливка с тёмным в тёмной теме */
[data-theme="dark"] .btn-primary { background: linear-gradient(180deg, var(--accent-fill), #4a9dff); color: var(--on-accent); }
```
`.label` (`--text-2 #5b5b66`, 13px/600) = **6.47:1** — не трогать.
`.chip` и `.dish-tab` (`--text-2`) = **6.47:1** — не трогать.

---

## P1 — иерархия: ккал должен читаться первым

Сейчас `.nutri b:359` — 19px/700 у всех четырёх, цвет один (`--macro`). Ккал не отличается.
Заголовок 30px (`:144`), блюдо 22px (`:464`), ккал 26px инлайном (`index.html:138`).

```css
.macros { grid-template-columns: 1.3fr 1fr 1fr 1fr; }
.nutri b { font-size: 16px; font-weight: 600; }
.nutri.is-kcal b { font-size: 27px; font-weight: 800; letter-spacing: -0.7px; line-height: 1.05; }
.nutri.is-kcal { background: var(--glass-solid); }
.nutri.is-kcal span { color: var(--text-2); font-weight: 700; font-size: 12px; }
.totals__line b { font-size: 18px; font-weight: 800; }
#diary-today { font-size: 32px !important; font-weight: 800; letter-spacing: -0.8px; }
```
Инлайн `style="font-size:26px"` в `index.html:138` перекрыть через `#diary-today` (специфичность id
выше — `!important` не нужен, если убрать инлайн; иначе оставить `!important`).

---

## P1 — ритм и воздух

| Селектор | Было | Стало |
|---|---|---|
| `.view:154` | `gap: 14px` | `gap: 16px` |
| `.glass:169` | `padding: 18px` | `padding: 20px` |
| `.scanner:299` | `margin-top: 14px` | `margin-top: 16px` |
| `.total:412` | `margin-top: 14px; padding: 14px` | `margin-top: 16px; padding: 16px` |
| `.totals:502` | `margin-top: 14px; padding-top: 14px` | `margin-top: 16px; padding-top: 16px` |
| `.diary-item:508` | `padding: 14px 0` | `padding: 16px 0` |
| `.ingredient:476` | `padding: 12px 0` | `padding: 12px 0` (ок, шаг 4) |
| `.empty:500` | `margin: 18px 0` | `margin: 20px 0` |

Слипшиеся места: `.dish-name:461` (`padding: 4px 0`) вплотную к `.hint` — добавить
`.dish-name { margin-bottom: 4px }`. `.progress:549` `margin-top: 10px` → `12px`.

Тапы < 44px:
```css
.chip { min-height: 44px; display: inline-flex; align-items: center; padding: 0 16px; }  /* было 37.6 */
.dish-tab { min-height: 44px; display: inline-flex; align-items: center; padding: 0 16px; } /* было 39.6 */
.icon-btn { width: 44px; height: 44px; }   /* было 40 */
.mini-btn { width: 44px; height: 44px; }   /* было 36 */
.mini-btn svg { width: 18px; height: 18px; }
.star { min-width: 44px; min-height: 44px; display: grid; place-items: center; margin: -6px 0; }
```
`index.html:143` — убрать инлайн `min-height:42px` у `#goal-input` (наследует 48 от `.input`).

---

## P1 — переполнение на 390 px

- `.macros` 4 колонки: контент 318 px (390 − 32 − 40), ячейка 73.5 px, «1234» в 27px ≈ 62 px —
  влезает, но на 320 px ячейка 56 px и 4 цифры уже не влезают. Добавить:
  ```css
  .nutri b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nutri { min-width: 0; }
  ```
- `.stepper` 52/1fr/52 при 318 px → поле 198 px. Ок. На 320 px → 168 px, тоже ок.
- `.dish-tabs:439` — намеренный скролл, но тянет страницу по инерции:
  ```css
  .dish-tabs { overscroll-behavior-x: contain; scroll-snap-type: x proximity; }
  .dish-tab { scroll-snap-align: start; }
  ```
- `.inline-edit input { max-width: 110px }` + 2 кнопки на 320 px → переполнение:
  ```css
  .inline-edit { flex-wrap: wrap; }
  .inline-edit input { max-width: none; flex: 1 1 96px; min-width: 0; }
  ```
- `.diary-head:510` — длинное имя не сжимается:
  ```css
  .diary-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .diary-date { flex: 0 0 auto; }
  .product__name { overflow-wrap: anywhere; }
  ```

---

## P1 — микроанимации для «дорогого» ощущения

```css
/* нажатие: не только scale, но и свет */
.btn { transition: transform .14s var(--ease), background .18s var(--ease), box-shadow .18s var(--ease), filter .18s var(--ease); }
.btn:active { transform: scale(0.975); filter: brightness(0.96); }
.btn-primary:active { box-shadow: 0 2px 8px rgba(10, 99, 201, 0.3); }

/* чипы и макросы — пружинка */
.chip, .nutri, .badge { transition: transform .14s var(--ease), background .2s var(--ease); }
.chip:active { transform: scale(0.95); }

/* таб: иконка подпрыгивает на 1 px при активации */
.tab svg { transition: transform .22s var(--ease); }
.tab[aria-selected="true"] svg { transform: translateY(-1.5px); }

/* вход экрана «эппловской» кривой */
.view { animation: fade-up .34s cubic-bezier(0.22, 1, 0.36, 1); }

/* строки списка лесенкой: в JS el.style.setProperty('--i', index) */
.ingredient, .diary-item { animation: fade-up .3s var(--ease) both; animation-delay: calc(var(--i, 0) * 26ms); }

/* кольцо приготовления — пружина на галочке */
.cook-check { animation: check-in .3s cubic-bezier(0.34, 1.56, 0.64, 1) .72s forwards; }
```
`@media (prefers-reduced-motion: reduce)` уже есть (`:650`) — добавить туда
`.ingredient, .diary-item { animation: none; }`.

---

## P2 — таб-бар и safe-area

- `.views:149` `padding-bottom: 104px + safe`; фактическая высота таб-бара
  8 + (6+50+6+2) + 8 + safe = **80 + safe** → запас 24 px. Перекрытия нет.
- `.tabbar:568` `padding: 8px 12px` при контенте `.view:155` `16px` — рассинхрон:
  ```css
  .tabbar { padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); }
  ```
- `.toast:660` `bottom: calc(112px + ...)` — магическое число. Ввести переменную:
  ```css
  :root { --tabbar-h: 80px; }
  .views { padding-bottom: calc(var(--tabbar-h) + 24px + env(safe-area-inset-bottom)); }
  .toast { bottom: calc(var(--tabbar-h) + 32px + env(safe-area-inset-bottom)); }
  ```

---

## P2 — тёмная тема: провалы

Все переменные переопределены (`:31-53` и `:55-79`), дыр нет. Но:
- `styles.css:91-92` — радиальные тинты жёстко синие/фиолетовые в обеих темах, на `#0a0a0c`
  дают мутное свечение. Вынести в переменные:
  ```css
  :root { --glow-1: rgba(0,122,255,0.16); --glow-2: rgba(140,120,255,0.14); }
  [data-theme="dark"] { --glow-1: rgba(10,132,255,0.12); --glow-2: rgba(140,120,255,0.08); }
  ```
- `.btn-glass.is-on:252` — жёлтый `#ffd666` чужой в сине-нейтральной палитре:
  ```css
  .btn-glass.is-on { background: rgba(255,255,255,0.92); color: #0A0A0C; border-color: rgba(255,255,255,0.6); }
  ```
- `.star.is-on:544` — жёсткий `#f5a623` (см. P0, заменить на `#C77800`).
- `.toast:667` `rgba(28,28,33,.94)` — тёмный в обеих темах, это ок.

---

## P2 — анимация приготовления длиннее спецификации

`app.js:616` (1100 мс) + `app.js:640` (700 мс) = **1800 мс** при требовании 1–1.5 с.
Галочка стартует на 0.95 с и заканчивается на 1.3 с, а текст меняется на 1.1 с — рассинхрон.

```css
.cook-ring .bar { animation: ring-fill 0.95s var(--ease) forwards; }
.cook-check { animation: check-in 0.3s cubic-bezier(0.34,1.56,0.64,1) 0.72s forwards; }
```
```js
// app.js:616 → 950 ; app.js:640 → 500   (итого 1.45 с)
```
Плюс доступность на `#cook-overlay`: `role="status" aria-live="polite"`.

---

## Итог: 10 строк для замены в :root

```css
--glass: rgba(255, 255, 255, 0.62);
--glass-2: rgba(255, 255, 255, 0.55);
--glass-border: rgba(20, 24, 34, 0.12);
--glass-hi: rgba(255, 255, 255, 0.9);
--text-3: #6E6E78;
--accent: #0A63C9;
--accent-2: #1470D8;
--danger: #C0302A;
--warn: #8A5200;
--shadow: 0 1px 2px rgba(20,22,28,.06), 0 14px 36px rgba(20,22,28,.10), inset 0 1px 0 rgba(255,255,255,.75);
```

## Что уже хорошо
`[hidden]{display:none!important}` (`:83`), радиусы 28/22/16/12, `tabular-nums` везде,
`-webkit-tap-highlight-color: transparent`, `prefers-reduced-motion` (`:650`),
safe-area в `.topbar`/`.tabbar`/`.toast`, полное переопределение тёмной темы,
`viewport-fit=cover`, `apple-mobile-web-app-status-bar-style`.
