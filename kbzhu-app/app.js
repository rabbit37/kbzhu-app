(() => {
  'use strict';

  const state = {
    product: null,
    grams: 100,
    ingredients: []
  };

  const $ = (id) => document.getElementById(id);
  const round = (value) => Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
  const valueOrNull = (value) => {
    if (value == null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const fmt = (value, suffix = '') => value == null ? 'н/д' : `${round(value)}${suffix}`;

  function ensureControls() {
    const card = $('product-card');
    if (!card || $('portion-controls')) return;
    card.insertAdjacentHTML('beforeend', `
      <div id="portion-controls" style="margin-top:16px">
        <label class="label" for="portion-grams">Вес порции, г</label>
        <div class="field">
          <input class="input" id="portion-grams" type="number" min="1" step="1" value="100" inputmode="numeric">
          <button class="btn" id="btn-add-dish" type="button">В блюдо</button>
        </div>
        <div id="portion-total" class="hint" style="margin-top:8px"></div>
      </div>`);
    $('portion-grams').addEventListener('input', () => {
      state.grams = Math.max(1, Number($('portion-grams').value) || 1);
      renderPortion();
    });
    $('btn-add-dish').addEventListener('click', addCurrentIngredient);
  }

  function renderProduct(product) {
    state.product = product;
    $('manual-product-form')?.remove();
    state.grams = 100;
    ensureControls();
    $('portion-grams').value = '100';
    const card = $('product-card');
    card.querySelector('.product__name').textContent = product.name || 'Без названия';
    card.querySelector('.product__brand').textContent = product.brand || 'Источник: Open Food Facts';
    const values = [product.kcal, product.protein, product.fat, product.carbs];
    card.querySelectorAll('.nutri b').forEach((node, index) => {
      node.textContent = fmt(values[index]);
    });
    renderPortion();
  }

  function renderPortion() {
    const p = state.product;
    if (!p || !$('portion-total')) return;
    const g = state.grams;
    $('portion-total').textContent = `На ${g} г: ${fmt(calc(p.kcal, g))} ккал · Б ${fmt(calc(p.protein, g))} г · Ж ${fmt(calc(p.fat, g))} г · У ${fmt(calc(p.carbs, g))} г`;
  }

  function calc(value100, grams) {
    return value100 == null ? null : value100 * grams / 100;
  }

  function readNutriments(n) {
    let kcal = valueOrNull(n['energy-kcal_100g']);
    if (kcal == null && valueOrNull(n['energy_100g']) != null) kcal = valueOrNull(n['energy_100g']) / 4.184;
    return {
      kcal: round(kcal),
      protein: round(valueOrNull(n['proteins_100g'])),
      fat: round(valueOrNull(n['fat_100g'])),
      carbs: round(valueOrNull(n['carbohydrates_100g']))
    };
  }

  async function lookup(code) {
    if (!/^\d{8,14}$/.test(code)) throw new Error('Введите корректный штрихкод: от 8 до 14 цифр.');
    if (!navigator.onLine) throw new Error('Нет интернета. Введите данные продукта вручную.');
    let response;
    try {
      response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_ru,brands,nutriments`);
    } catch (_) {
      throw new Error('Не удалось связаться с базой. Проверьте интернет или введите данные вручную.');
    }
    if (!response.ok) throw new Error(`База продуктов временно недоступна (${response.status}).`);
    const data = await response.json();
    if (data.status !== 1 || !data.product) throw new Error('Продукт не найден в базе. Введите КБЖУ вручную.');
    const n = readNutriments(data.product.nutriments || {});
    return {
      name: data.product.product_name_ru || data.product.product_name || `Штрихкод ${code}`,
      brand: data.product.brands || '',
      code,
      ...n
    };
  }

  function showError(message) {
    let box = $('lookup-error');
    if (!box) {
      box = document.createElement('p');
      box.id = 'lookup-error';
      box.className = 'hint';
      box.style.color = 'var(--danger)';
      $('barcode').closest('.card').appendChild(box);
    }
    box.textContent = message;
    let form = $('manual-product-form');
    if (!form && message) {
      form = document.createElement('form');
      form.id = 'manual-product-form';
      form.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px solid var(--border)';
      form.innerHTML = `
        <p class="label">Ввести данные вручную (на 100 г)</p>
        <input class="input" name="name" required placeholder="Название продукта" style="margin-bottom:8px">
        <div class="field"><input class="input" name="kcal" required type="number" min="0" step="0.1" placeholder="ккал"><input class="input" name="protein" required type="number" min="0" step="0.1" placeholder="Белки"></div>
        <div class="field" style="margin-top:8px"><input class="input" name="fat" required type="number" min="0" step="0.1" placeholder="Жиры"><input class="input" name="carbs" required type="number" min="0" step="0.1" placeholder="Углеводы"></div>
        <button class="btn btn--primary btn--block" type="submit" style="margin-top:8px">Использовать продукт</button>`;
      $('barcode').closest('.card').appendChild(form);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = new FormData(form);
        renderProduct({ name: data.get('name'), brand: 'Введено вручную', code: '', kcal: valueOrNull(data.get('kcal')), protein: valueOrNull(data.get('protein')), fat: valueOrNull(data.get('fat')), carbs: valueOrNull(data.get('carbs')) });
        form.remove();
        box.textContent = '';
      });
    }
  }

  function addCurrentIngredient() {
    if (!state.product) return;
    const grams = Math.max(1, Number($('portion-grams').value) || 1);
    state.ingredients.push({ ...state.product, grams, id: Date.now() + Math.random() });
    renderIngredients();
    document.querySelector('[data-view="dish"]').click();
  }

  function ingredientTotals(ingredient) {
    return {
      kcal: calc(ingredient.kcal, ingredient.grams),
      protein: calc(ingredient.protein, ingredient.grams),
      fat: calc(ingredient.fat, ingredient.grams),
      carbs: calc(ingredient.carbs, ingredient.grams)
    };
  }

  function sumIngredients() {
    return state.ingredients.reduce((sum, item) => {
      const t = ingredientTotals(item);
      ['kcal', 'protein', 'fat', 'carbs'].forEach((key) => {
        if (t[key] == null) sum[key] = null;
        else if (sum[key] != null) sum[key] += t[key];
      });
      sum.grams += item.grams;
      return sum;
    }, { kcal: 0, protein: 0, fat: 0, carbs: 0, grams: 0 });
  }

  function renderIngredients() {
    const empty = $('dish-empty');
    const card = empty && empty.closest('.card');
    if (!card) return;
    card.querySelectorAll('.ingredient-row,.dish-summary').forEach((node) => node.remove());
    empty.style.display = state.ingredients.length ? 'none' : '';
    state.ingredients.forEach((item, index) => {
      const totals = ingredientTotals(item);
      const row = document.createElement('div');
      row.className = 'ingredient-row';
      row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:12px 0;border-top:1px solid var(--border)';
      row.innerHTML = `<div style="flex:1"><b>${escapeHtml(item.name)}</b><div class="hint">${item.grams} г · ${fmt(totals.kcal)} ккал · Б ${fmt(totals.protein)} · Ж ${fmt(totals.fat)} · У ${fmt(totals.carbs)}</div></div><button class="btn" type="button" data-remove="${index}" aria-label="Удалить ингредиент">Удалить</button>`;
      card.appendChild(row);
    });
    card.querySelectorAll('[data-remove]').forEach((button) => button.addEventListener('click', () => {
      state.ingredients.splice(Number(button.dataset.remove), 1);
      renderIngredients();
    }));
    const total = sumIngredients();
    const summary = document.createElement('div');
    summary.className = 'dish-summary';
    summary.style.cssText = 'border-top:1px solid var(--border);padding-top:12px;margin-top:8px';
    summary.innerHTML = `<b>Итого блюда</b><div class="hint">${total.grams} г · ${fmt(total.kcal)} ккал · Б ${fmt(total.protein)} г · Ж ${fmt(total.fat)} г · У ${fmt(total.carbs)} г</div>`;
    card.appendChild(summary);
    const cook = $('btn-cook');
    if (cook) {
      cook.disabled = !state.ingredients.length;
      cook.style.opacity = state.ingredients.length ? '1' : '.5';
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
  }

  let codeReader = null;
  $('btn-scan')?.addEventListener('click', async () => {
    const button = $('btn-scan');
    if (!window.ZXing || !window.ZXing.BrowserMultiFormatReader) {
      showError('Сканер не загрузился. Введите штрихкод вручную.');
      return;
    }
    if (!document.getElementById('camera-video')) {
      const video = document.createElement('video');
      video.id = 'camera-video';
      video.setAttribute('playsinline', '');
      video.style.cssText = 'width:100%;margin-top:12px;border-radius:14px;background:#111;max-height:260px;object-fit:cover';
      $('view-scan').insertBefore(video, $('view-scan').firstElementChild.nextElementSibling);
    }
    const video = $('camera-video');
    button.disabled = true;
    button.textContent = 'Наводите камеру…';
    try {
      if (!window.isSecureContext) throw new Error('Камера требует HTTPS или localhost.');
      codeReader = new ZXing.BrowserMultiFormatReader();
      await codeReader.decodeFromVideoDevice(undefined, video, (result) => {
        if (!result) return;
        const text = result.getText();
        codeReader?.reset();
        $('barcode').value = text;
        button.disabled = false;
        button.textContent = 'Сканировать';
        $('btn-lookup')?.click();
      });
    } catch (error) {
      codeReader?.reset();
      button.disabled = false;
      button.textContent = 'Сканировать';
      showError(error.message || 'Камера недоступна. Разрешите доступ к камере или введите штрихкод вручную.');
    }
  });

  $('btn-lookup')?.addEventListener('click', async () => {
    showError('');
    const button = $('btn-lookup');
    button.disabled = true;
    button.textContent = 'Ищу…';
    try {
      renderProduct(await lookup($('barcode').value.replace(/\D/g, '')));
    } catch (error) {
      showError(error.message || 'Не удалось найти продукт.');
    } finally {
      button.disabled = false;
      button.textContent = 'Найти';
    }
  });

  $('barcode')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') $('btn-lookup')?.click();
  });

  $('btn-cook')?.addEventListener('click', () => {
    const total = sumIngredients();
    const button = $('btn-cook');
    button.textContent = `Блюдо готово: ${fmt(total.kcal)} ккал · Б ${fmt(total.protein)} · Ж ${fmt(total.fat)} · У ${fmt(total.carbs)}`;
    button.disabled = true;
    setTimeout(() => {
      button.textContent = 'Приготовить блюдо';
      button.disabled = false;
    }, 2500);
  });
})();
