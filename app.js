(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const STORE = 'kbzhu-app-v2';

  const state = {
    product: null,
    grams: 100,
    dishes: [],
    activeDishId: null,
    diary: [],
    goal: 2000
  };

  /* ---------------- утилиты ---------------- */
  const round = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
  const num = (v) => {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const fmt = (v, s = '') => (v == null ? 'н/д' : `${round(v)}${s}`);
  const esc = (v) => String(v).replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const calc = (per100, grams) => (per100 == null ? null : (per100 * grams) / 100);

  function toast(message, ms = 2600) {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, ms);
  }

  /* ---------------- хранилище ---------------- */
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        dishes: state.dishes,
        activeDishId: state.activeDishId,
        diary: state.diary,
        goal: state.goal,
        theme: document.documentElement.dataset.theme
      }));
    } catch (_) { /* приватный режим — молча живём в памяти */ }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.dishes)) state.dishes = data.dishes;
      if (Array.isArray(data.diary)) state.diary = data.diary;
      if (typeof data.goal === 'number') state.goal = data.goal;
      if (typeof data.theme === 'string') document.documentElement.dataset.theme = data.theme;
      if (data.activeDishId) state.activeDishId = data.activeDishId;
    } catch (_) { /* повреждённые данные игнорируем */ }
  }

  /* ---------------- блюда ---------------- */
  function newDish(name) {
    const dish = {
      id: uid(),
      name: name || `Блюдо ${state.dishes.length + 1}`,
      ingredients: [],
      createdAt: Date.now()
    };
    state.dishes.push(dish);
    state.activeDishId = dish.id;
    save();
    renderDishes();
    return dish;
  }

  function activeDish() {
    return state.dishes.find((d) => d.id === state.activeDishId) || null;
  }

  function ensureDish() {
    return activeDish() || newDish();
  }

  function ingredientTotals(item) {
    return {
      kcal: calc(item.kcal, item.grams),
      protein: calc(item.protein, item.grams),
      fat: calc(item.fat, item.grams),
      carbs: calc(item.carbs, item.grams)
    };
  }

  function dishTotals(dish) {
    const sum = { kcal: 0, protein: 0, fat: 0, carbs: 0, grams: 0, partial: false };
    (dish?.ingredients || []).forEach((item) => {
      const t = ingredientTotals(item);
      ['kcal', 'protein', 'fat', 'carbs'].forEach((k) => {
        if (t[k] == null) sum.partial = true;
        else if (sum[k] != null) sum[k] += t[k];
      });
      sum.grams += item.grams;
    });
    return sum;
  }

  function renderDishes() {
    const tabs = $('dish-tabs');
    tabs.innerHTML = '';
    state.dishes.forEach((dish) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dish-tab' + (dish.id === state.activeDishId ? ' is-active' : '');
      btn.dataset.dish = dish.id;
      btn.textContent = dish.name || 'Без названия';
      btn.addEventListener('click', () => {
        state.activeDishId = dish.id;
        save();
        renderDishes();
      });
      tabs.appendChild(btn);
    });

    const dish = activeDish();
    const nameInput = $('dish-name');
    const list = $('dish-ingredients');
    list.innerHTML = '';

    if (!dish) {
      nameInput.value = '';
      nameInput.placeholder = 'Название блюда';
      $('dish-empty').hidden = false;
      $('dish-empty').textContent = 'Блюд пока нет. Нажмите «Новое блюдо».';
      $('dish-totals').innerHTML = '';
      $('btn-cook').disabled = true;
      $('btn-delete-dish').disabled = true;
      renderTargetDishes();
      return;
    }

    nameInput.value = dish.name;
    $('btn-delete-dish').disabled = false;
    $('dish-empty').hidden = dish.ingredients.length > 0;

    dish.ingredients.forEach((item, index) => {
      const t = ingredientTotals(item);
      const exp = expiryInfo(item.expiry);
      const expTag = exp && exp.days <= 3
        ? ` <span class="badge badge--mini ${exp.cls}">${exp.text}</span>`
        : '';
      const row = document.createElement('div');
      row.className = 'ingredient';
      row.style.setProperty('--i', String(index));
      row.innerHTML = `
        <div class="ingredient__body">
          <div class="ingredient__name">${esc(item.name)}${expTag}</div>
          <div class="ingredient__meta">${item.grams} г · ${fmt(t.kcal)} ккал · Б ${fmt(t.protein)} · Ж ${fmt(t.fat)} · У ${fmt(t.carbs)}</div>
        </div>
        <div class="ingredient__actions">
          <button class="mini-btn" type="button" data-edit="${index}" aria-label="Изменить">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4l10-10-4-4L4 16v4z"/></svg>
          </button>
          <button class="mini-btn is-danger" type="button" data-del="${index}" aria-label="Удалить">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
          </button>
        </div>`;
      list.appendChild(row);

      row.querySelector('[data-del]').addEventListener('click', () => {
        dish.ingredients.splice(index, 1);
        save();
        renderDishes();
      });
      row.querySelector('[data-edit]').addEventListener('click', () => openIngredientEditor(row, dish, index));
    });

    const total = dishTotals(dish);
    $('dish-totals').innerHTML = `
      <div class="totals__line"><span>Вес блюда</span><b>${round(total.grams)} г</b></div>
      <div class="totals__line"><span>Калории</span><b>${fmt(total.kcal)} ккал</b></div>
      <div class="totals__line"><span>Белки</span><b>${fmt(total.protein)} г</b></div>
      <div class="totals__line"><span>Жиры</span><b>${fmt(total.fat)} г</b></div>
      <div class="totals__line"><span>Углеводы</span><b>${fmt(total.carbs)} г</b></div>
      ${total.partial ? '<p class="hint error">Часть данных отсутствует — итог неполный.</p>' : ''}`;

    $('btn-cook').disabled = dish.ingredients.length === 0;
    renderTargetDishes();
  }

  function openIngredientEditor(row, dish, index) {
    const item = dish.ingredients[index];
    const editor = document.createElement('div');
    editor.className = 'inline-edit';
    editor.innerHTML = `
      <input class="input" type="text" value="${esc(item.name)}" aria-label="Название" data-field="name">
      <input class="input" type="number" min="1" step="1" value="${item.grams}" aria-label="Вес" data-field="grams" style="flex:0 1 92px">
      <input class="input" type="date" value="${esc(item.expiry || '')}" aria-label="Срок годности" data-field="expiry" style="flex:0 1 148px">
      <button class="btn btn-secondary" type="button" style="min-height:44px;padding:0 12px">ОК</button>`;
    row.replaceWith(editor);

    const nameField = editor.querySelector('[data-field="name"]');
    const gramsField = editor.querySelector('[data-field="grams"]');
    const expiryField = editor.querySelector('[data-field="expiry"]');
    const apply = () => {
      const name = nameField.value.trim();
      const grams = Math.max(1, Math.round(num(gramsField.value) || 1));
      if (name) item.name = name;
      item.grams = grams;
      item.expiry = expiryField.value || '';
      save();
      renderDishes();
    };
    editor.querySelector('button').addEventListener('click', apply);
    gramsField.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
    nameField.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
    nameField.focus();
  }

  function renderTargetDishes() {
    const select = $('target-dish');
    select.innerHTML = '';
    if (!state.dishes.length) {
      const opt = document.createElement('option');
      opt.textContent = 'Новое блюдо';
      opt.value = '';
      select.appendChild(opt);
      return;
    }
    state.dishes.forEach((dish) => {
      const opt = document.createElement('option');
      opt.value = dish.id;
      opt.textContent = dish.name || 'Без названия';
      if (dish.id === state.activeDishId) opt.selected = true;
      select.appendChild(opt);
    });
  }

  /* ---------------- дневник ---------------- */
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function renderDiary() {
    const list = $('diary-list');
    list.innerHTML = '';
    const today = todayKey();

    const entries = [...state.diary].sort((a, b) => b.createdAt - a.createdAt);
    $('diary-empty').hidden = entries.length > 0;

    entries.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = 'diary-item';
      row.style.setProperty('--i', String(Math.min(index, 8)));
      row.innerHTML = `
        <div class="diary-head">
          <div class="diary-name">${esc(entry.name)}</div>
          <div class="diary-date">${esc(entry.dateLabel)}</div>
        </div>
        <div class="diary-meta">${fmt(entry.kcal)} ккал · Б ${fmt(entry.protein)} · Ж ${fmt(entry.fat)} · У ${fmt(entry.carbs)}</div>
        ${Array.isArray(entry.ingredients) && entry.ingredients.length
          ? `<details class="diary-details"><summary>Состав (${entry.ingredients.length})</summary>
               <ul class="diary-ingredients">${entry.ingredients
                 .map((i) => {
                   const exp = expiryInfo(i.expiry);
                   const tag = exp ? ` <span class="badge badge--mini ${exp.cls}">${exp.text}</span>` : '';
                   return `<li>${esc(i.name)} — ${round(i.grams)} г${tag}</li>`;
                 })
                 .join('')}</ul>
             </details>`
          : ''}
        <div class="stars"></div>`;
      list.appendChild(row);

      const stars = row.querySelector('.stars');
      for (let i = 1; i <= 5; i += 1) {
        const star = document.createElement('button');
        star.type = 'button';
        star.className = 'star' + (entry.rating >= i ? ' is-on' : '');
        star.textContent = '★';
        star.setAttribute('aria-label', `Оценка ${i}`);
        star.addEventListener('click', () => {
          entry.rating = entry.rating === i ? 0 : i;
          save();
          renderDiary();
        });
        stars.appendChild(star);
      }
    });

    const sumToday = state.diary
      .filter((e) => e.dateKey === today)
      .reduce((s, e) => s + (e.kcal || 0), 0);

    $('diary-today').innerHTML = `${round(sumToday)} <span>ккал</span>`;
    const goal = state.goal || 0;
    const pct = goal > 0 ? Math.min(100, (sumToday / goal) * 100) : 0;
    $('goal-bar').style.width = `${pct}%`;
    $('goal-left').textContent = goal > 0
      ? `Осталось ${round(Math.max(0, goal - sumToday))} ккал из ${goal}`
      : 'Укажите цель по калориям';
    const goalInput = $('goal-input');
    if (document.activeElement !== goalInput) goalInput.value = goal || '';
  }

  /* ---------------- сканер ---------------- */
  let reader = null;
  let scanning = false;
  let torchOn = false;
  let videoTrack = null;

  function showScanner(show) {
    $('scanner').hidden = !show;
    $('btn-scan').textContent = 'Сканировать';
  }

  async function stopScanner() {
    scanning = false;
    try { reader?.reset(); } catch (_) { /* noop */ }
    reader = null;
    try {
      videoTrack?.stop();
      videoTrack = null;
    } catch (_) { /* noop */ }
    const video = $('camera-video');
    if (video.srcObject) {
      video.srcObject.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
    torchOn = false;
    $('btn-torch').classList.remove('is-on');
    showScanner(false);
  }

  async function startScanner() {
    if (scanning) return;
    if (!window.ZXing || !window.ZXing.BrowserMultiFormatReader) {
      toast('Сканер не загрузился. Введите код вручную.');
      return;
    }
    if (!window.isSecureContext) {
      toast('Камера работает только по HTTPS. Введите код вручную.');
      return;
    }

    $('lookup-error').hidden = true;
    showScanner(true);
    scanning = true;
    $('btn-scan').textContent = 'Ищу камеру…';

    try {
      reader = new ZXing.BrowserMultiFormatReader();
      const video = $('camera-video');

      // decodeFromVideoDevice резолвится только при остановке — не ждём его.
      const started = reader.decodeFromVideoDevice(undefined, video, (result) => {
        if (!result || !scanning) return;
        const text = String(result.getText() || '').trim();
        if (!text) return;
        scanning = false;
        stopScanner();
        handleScanned(text);
      });

      if (started && typeof started.catch === 'function') {
        started.catch((error) => {
          if (!scanning) return;
          stopScanner();
          toast(cameraErrorText(error));
        });
      }

      // поток появляется асинхронно — забираем трек для фонарика
      const grabTrack = (attempt = 0) => {
        if (!scanning) return;
        const track = video.srcObject?.getVideoTracks?.()[0] || null;
        if (track) {
          videoTrack = track;
          $('btn-scan').textContent = 'Сканировать';
          return;
        }
        if (attempt < 20) setTimeout(() => grabTrack(attempt + 1), 150);
        else {
          toast('Камера не запустилась. Введите код вручную.');
          stopScanner();
        }
      };
      grabTrack();
    } catch (error) {
      stopScanner();
      toast(cameraErrorText(error));
    }
  }

  function cameraErrorText(error) {
    const text = `${error?.name || ''} ${error?.message || ''}`;
    if (/NotAllowed|Permission/i.test(text)) return 'Доступ к камере запрещён. Разрешите его в настройках Safari.';
    if (/NotFound|Devices|Overconstrained/i.test(text)) return 'Камера не найдена на этом устройстве.';
    return error?.message || 'Не удалось запустить камеру.';
  }

  async function toggleTorch() {
    if (!videoTrack) return;
    try {
      torchOn = !torchOn;
      await videoTrack.applyConstraints({ advanced: [{ torch: torchOn }] });
      $('btn-torch').classList.toggle('is-on', torchOn);
    } catch (_) {
      torchOn = false;
      $('btn-torch').classList.remove('is-on');
      toast('Фонарик недоступен на этом устройстве.');
    }
  }

  function handleScanned(text) {
    const clean = String(text).trim();

    // обычный товарный штрихкод
    if (/^\d{8,14}$/.test(clean)) {
      $('barcode').value = clean;
      lookup(clean);
      return;
    }

    // QR со ссылкой на продукт Open Food Facts — берём код из адреса
    const offMatch = clean.match(/openfoodfacts\.org\/(?:product|api\/v2\/product)\/(\d{8,14})/i);
    if (offMatch) {
      $('barcode').value = offMatch[1];
      toast('Из QR взят код товара');
      lookup(offMatch[1]);
      return;
    }

    // QR с числовым кодом товара в тексте (например «Штрихкод: 4600123456789»)
    const digits = clean.match(/(?:^|\D)(\d{8,14})(?:\D|$)/);
    if (digits && !/^https?:\/\//i.test(clean)) {
      $('barcode').value = digits[1];
      toast('Из QR взят код товара');
      lookup(digits[1]);
      return;
    }

    if (/^https?:\/\//i.test(clean)) {
      toast('Это обычная QR-ссылка, а не код продукта. Отсканируйте штрихкод на упаковке.');
      return;
    }

    $('barcode').value = clean;
    toast('Код прочитан, но это не товарный штрихкод.');
  }

  /* ---------------- Open Food Facts ---------------- */
  function readNutriments(n) {
    let kcal = num(n['energy-kcal_100g']);
    if (kcal == null) {
      const kj = num(n['energy_100g']);
      if (kj != null) kcal = kj / 4.184;
    }
    return {
      kcal: round(kcal),
      protein: round(num(n['proteins_100g'])),
      fat: round(num(n['fat_100g'])),
      carbs: round(num(n['carbohydrates_100g']))
    };
  }

  async function lookup(code) {
    const clean = String(code).replace(/\D/g, '');
    $('lookup-error').hidden = true;

    if (!/^\d{8,14}$/.test(clean)) {
      showError('Введите корректный штрихкод: от 8 до 14 цифр.');
      return;
    }
    if (!navigator.onLine) {
      showError('Нет интернета. Введите данные продукта вручную.');
      $('manual-product-form').hidden = false;
      return;
    }

    const btn = $('btn-lookup');
    btn.disabled = true;
    btn.textContent = 'Ищу…';

    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json` +
        '?fields=product_name,product_name_ru,brands,nutriments,expiration_date'
      );
      // Open Food Facts отдаёт 404, когда продукта просто нет в базе —
      // это не сбой сервера, поэтому показываем «не найден», а не «база недоступна».
      if (res.status === 404) {
        showError('Продукт не найден в базе. Введите КБЖУ вручную.');
        $('manual-product-form').hidden = false;
        return;
      }
      if (!res.ok) throw new Error(`База недоступна (${res.status}). Попробуйте позже.`);
      const data = await res.json();

      if (data.status !== 1 || !data.product) {
        showError('Продукт не найден в базе. Введите КБЖУ вручную.');
        $('manual-product-form').hidden = false;
        return;
      }

      const p = data.product;
      renderProduct({
        name: p.product_name_ru || p.product_name || `Штрихкод ${clean}`,
        brand: p.brands || '',
        code: clean,
        expiry: p.expiration_date || '',
        ...readNutriments(p.nutriments || {})
      });
      $('manual-product-form').hidden = true;
    } catch (error) {
      showError(error.message || 'Не удалось получить данные. Введите вручную.');
      $('manual-product-form').hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Найти';
    }
  }

  function showError(message) {
    const el = $('lookup-error');
    el.textContent = message;
    el.hidden = !message;
  }

  /* ---------------- карточка продукта ---------------- */
  function renderProduct(product) {
    state.product = product;
    state.grams = 100;

    $('product-card').hidden = false;
    $('product-name').textContent = product.name || 'Без названия';
    $('product-brand').textContent = product.brand || 'Open Food Facts';
    $('p-kcal').textContent = fmt(product.kcal);
    $('p-protein').textContent = fmt(product.protein);
    $('p-fat').textContent = fmt(product.fat);
    $('p-carbs').textContent = fmt(product.carbs);
    $('portion-grams').value = '100';
    $('product-expiry').value = product.expiry || '';

    renderExpiry();
    renderPortion();
    renderTargetDishes();
    $('product-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderPortion() {
    const p = state.product;
    if (!p) return;
    const g = state.grams;
    $('portion-total').textContent =
      `На ${g} г: ${fmt(calc(p.kcal, g))} ккал · Б ${fmt(calc(p.protein, g))} · Ж ${fmt(calc(p.fat, g))} · У ${fmt(calc(p.carbs, g))}`;
  }

  /* Правильное склонение: 1 день, 2 дня, 5 дней */
  function daysWord(n) {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return 'дней';
    if (last === 1) return 'день';
    if (last >= 2 && last <= 4) return 'дня';
    return 'дней';
  }

  /* Остаток срока годности. Считаем от локальной полуночи,
     чтобы не съезжать на день из-за часового пояса. */
  function expiryInfo(value) {
    if (!value) return null;
    const date = new Date(value + 'T00:00:00');
    if (Number.isNaN(date.getTime())) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round((date - today) / 86400000);

    if (days < 0) return { cls: 'is-danger', days, text: `Просрочен ${Math.abs(days)} ${daysWord(days)}` };
    if (days === 0) return { cls: 'is-warn', days, text: 'Истекает сегодня' };
    if (days <= 3) return { cls: 'is-warn', days, text: `Осталось ${days} ${daysWord(days)}` };
    return { cls: 'is-ok', days, text: `Годен до ${date.toLocaleDateString('ru-RU')}` };
  }

  function renderExpiry() {
    const badge = $('expiry-badge');
    const info = expiryInfo($('product-expiry').value);
    if (!info) { badge.hidden = true; return; }
    badge.hidden = false;
    badge.className = `badge ${info.cls}`;
    badge.textContent = info.text;
  }

  function addCurrentToDish() {
    if (!state.product) {
      toast('Сначала найдите продукт.');
      return;
    }
    const targetId = $('target-dish').value;
    let dish;
    if (targetId) {
      dish = state.dishes.find((d) => d.id === targetId);
      state.activeDishId = targetId;
    } else {
      dish = newDish();
    }
    if (!dish) dish = newDish();

    dish.ingredients.push({
      id: uid(),
      name: state.product.name,
      grams: state.grams,
      kcal: state.product.kcal,
      protein: state.product.protein,
      fat: state.product.fat,
      carbs: state.product.carbs,
      expiry: $('product-expiry').value || '',
      code: state.product.code || ''
    });

    save();
    renderDishes();
    toast(`«${state.product.name}» добавлен в «${dish.name}»`);
    switchView('dish');
  }

  /* ---------------- приготовление ---------------- */
  function cookDish() {
    const dish = activeDish();
    if (!dish || !dish.ingredients.length) return;
    if (cookDish._busy) return;
    cookDish._busy = true;

    const total = dishTotals(dish);
    $('cook-overlay').hidden = false;
    $('cook-text').textContent = 'Готовим блюдо…';

    setTimeout(() => {
      $('cook-text').textContent = 'Блюдо готово';

      const now = new Date();
      state.diary.push({
        id: uid(),
        name: dish.name || 'Без названия',
        dateKey: todayKey(),
        dateLabel: now.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' }),
        createdAt: Date.now(),
        kcal: total.kcal,
        protein: total.protein,
        fat: total.fat,
        carbs: total.carbs,
        grams: total.grams,
        rating: 0,
        ingredients: dish.ingredients.map((i) => ({ name: i.name, grams: i.grams, expiry: i.expiry || '' }))
      });

      dish.ingredients = [];
      save();
      renderDishes();
      renderDiary();

      setTimeout(() => {
        $('cook-overlay').hidden = true;
        cookDish._busy = false;
        switchView('diary');
        toast(`«${dish.name}» записано в дневник`);
      }, 500);
    }, 950);
  }

  /* ---------------- навигация ---------------- */
  const TITLES = { scan: 'Сканер', dish: 'Блюда', diary: 'Дневник' };

  function switchView(name) {
    if (name !== 'scan' && scanning) stopScanner();
    ['scan', 'dish', 'diary'].forEach((v) => {
      $(`view-${v}`).hidden = v !== name;
    });
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab.dataset.view === name));
    });
    $('view-title').textContent = TITLES[name] || 'КБЖУ';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- события ---------------- */
  function bind() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    $('btn-scan').addEventListener('click', startScanner);
    $('btn-stop').addEventListener('click', () => { stopScanner(); toast('Сканирование остановлено'); });
    $('btn-torch').addEventListener('click', toggleTorch);
    $('btn-lookup').addEventListener('click', () => lookup($('barcode').value));
    $('barcode').addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup($('barcode').value); });

    $('grams-minus').addEventListener('click', () => setGrams(state.grams - 10));
    $('grams-plus').addEventListener('click', () => setGrams(state.grams + 10));
    $('portion-grams').addEventListener('input', () => setGrams(num($('portion-grams').value) || 1, false));
    document.querySelectorAll('[data-grams]').forEach((chip) => {
      chip.addEventListener('click', () => setGrams(Number(chip.dataset.grams)));
    });

    $('product-expiry').addEventListener('change', renderExpiry);
    $('btn-add-dish').addEventListener('click', addCurrentToDish);

    $('manual-product-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      renderProduct({
        name: String(data.get('name') || 'Продукт').trim(),
        brand: 'Введено вручную',
        code: '',
        expiry: '',
        kcal: num(data.get('kcal')),
        protein: num(data.get('protein')),
        fat: num(data.get('fat')),
        carbs: num(data.get('carbs'))
      });
      e.target.hidden = true;
      showError('');
    });

    $('btn-new-dish').addEventListener('click', () => newDish());
    $('dish-name').addEventListener('input', () => {
      const dish = activeDish();
      if (!dish) return;
      dish.name = $('dish-name').value;
      save();
      const tab = document.querySelector(`.dish-tab[data-dish="${dish.id}"]`);
      if (tab) tab.textContent = dish.name || 'Без названия';
      renderTargetDishes();
    });

    $('btn-cook').addEventListener('click', cookDish);
    $('btn-delete-dish').addEventListener('click', () => {
      const dish = activeDish();
      if (!dish) return;
      if (!confirm(`Удалить «${dish.name}»?`)) return;
      state.dishes = state.dishes.filter((d) => d.id !== dish.id);
      state.activeDishId = state.dishes[0]?.id || null;
      save();
      renderDishes();
      toast('Блюдо удалено');
    });

    $('goal-input').addEventListener('input', () => {
      state.goal = Math.max(0, num($('goal-input').value) || 0);
      save();
      renderDiary();
    });

    $('btn-theme').addEventListener('click', () => {
      const order = ['auto', 'light', 'dark'];
      const current = document.documentElement.dataset.theme || 'auto';
      const next = order[(order.indexOf(current) + 1) % order.length];
      document.documentElement.dataset.theme = next;
      $('btn-theme').textContent = next === 'light' ? '☀' : next === 'dark' ? '☾' : '◐';
      save();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && scanning) stopScanner();
    });
  }

  function setGrams(value, syncInput = true) {
    state.grams = Math.max(1, Math.round(value));
    if (syncInput) $('portion-grams').value = state.grams;
    renderPortion();
  }

  /* ---------------- старт ---------------- */
  function init() {
    load();
    bind();
    const theme = document.documentElement.dataset.theme || 'auto';
    $('btn-theme').textContent = theme === 'light' ? '☀' : theme === 'dark' ? '☾' : '◐';
    if (!state.dishes.length) newDish('Блюдо 1');
    renderDishes();
    renderDiary();
    switchView('scan');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
