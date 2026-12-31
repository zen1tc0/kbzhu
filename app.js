/*
 * КБЖУ PWA — счётчик калорий и БЖУ.
 * Зеркало Android-версии: та же доменная логика (NutritionCalculator,
 * RecipeAnalyzer), та же схема данных и те же русские формулировки.
 * Все данные — локально в IndexedDB, без сети и регистрации.
 */
'use strict';

/* ==================== Домен (зеркало NutritionCalculator) ==================== */

const N0 = { kcal: 0, protein: 0, fat: 0, carbs: 0 };

function scaleN(n, grams) {
  if (!(grams > 0)) return { ...N0 };
  const k = grams / 100;
  return { kcal: n.kcal * k, protein: n.protein * k, fat: n.fat * k, carbs: n.carbs * k };
}

function sumN(list) {
  const t = { ...N0 };
  for (const n of list) {
    t.kcal += n.kcal; t.protein += n.protein; t.fat += n.fat; t.carbs += n.carbs;
  }
  return t;
}

function per100N(total, weight) {
  if (!(weight > 0)) return { ...N0 };
  const k = 100 / weight;
  return { kcal: total.kcal * k, protein: total.protein * k, fat: total.fat * k, carbs: total.carbs * k };
}

function divideN(total, parts) {
  if (!(parts > 0)) return { ...N0 };
  const k = 1 / parts;
  return { kcal: total.kcal * k, protein: total.protein * k, fat: total.fat * k, carbs: total.carbs * k };
}

function productPer100(p) {
  return { kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs };
}

/** Агрегация ингредиентов блюда (зеркало RecipeAnalyzer). */
function analyze(items) {
  const lines = items.map(({ product, grams }) => ({
    product,
    grams,
    nutrition: scaleN(productPer100(product), grams),
  }));
  const totalWeight = items.reduce((s, i) => s + Math.max(0, i.grams), 0);
  const total = sumN(lines.map((l) => l.nutrition));
  return { lines, totalWeight, total, per100: per100N(total, totalWeight) };
}

/* ==================== Форматирование (ru-RU) ==================== */

const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 1 });

const fmtKcal = (v) => nf0.format(v);
const fmtMacro = (v) => nf1.format(v);
const fmtGrams = (v) => nf1.format(v);

function macrosLine(n) {
  return `Б ${fmtMacro(n.protein)} · Ж ${fmtMacro(n.fat)} · У ${fmtMacro(n.carbs)}`;
}

function per100Line(n) {
  return `${fmtKcal(n.kcal)} ккал · ${macrosLine(n)}`;
}

function trimNumber(v) {
  return Number.isInteger(v) ? String(v) : String(v);
}

function parseNum(text) {
  const v = parseFloat(String(text).trim().replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

function ingredientsPlural(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ингредиент`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ингредиента`;
  return `${n} ингредиентов`;
}

function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/* ==================== Иконки (SVG, material) ==================== */

const ICONS = {
  search: '<path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
  add: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>',
  back: '<path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>',
  trash: '<path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>',
  edit: '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
  close: '<path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>',
  restaurant: '<path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z"/>',
  inventory: '<path d="M20 2H4c-1 0-2 .9-2 2v3.01c0 .72.43 1.35 1 1.69V20c0 1.1 1.1 2 2 2h14c.9 0 2-.9 2-2V8.7c.57-.34 1-.97 1-1.69V4c0-1.1-1-2-2-2zm-5 12H9v-2h6v2zm5-7H4V4h16v3z"/>',
  history: '<path d="M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[name]}</svg>`;
}

/* ==================== База данных (IndexedDB) ==================== */

const DB_NAME = 'kbzhu';
const DB_VERSION = 1;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
      db.createObjectStore('recipes', { keyPath: 'id', autoIncrement: true });
      const ing = db.createObjectStore('ingredients', { keyPath: 'id', autoIncrement: true });
      ing.createIndex('recipeId', 'recipeId');
      const logs = db.createObjectStore('logs', { keyPath: 'id', autoIncrement: true });
      logs.createIndex('loggedAt', 'loggedAt');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(stores, mode) {
  return openDB().then((db) => db.transaction(stores, mode));
}

function getAll(store) {
  return tx([store], 'readonly').then((t) => new Promise((resolve, reject) => {
    const req = t.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function getOne(store, id) {
  return tx([store], 'readonly').then((t) => new Promise((resolve, reject) => {
    const req = t.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  }));
}

function put(store, value) {
  return tx([store], 'readwrite').then((t) => new Promise((resolve, reject) => {
    const req = t.objectStore(store).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function del(store, id) {
  return tx([store], 'readwrite').then((t) => new Promise((resolve, reject) => {
    const req = t.objectStore(store).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  }));
}

function txDone(t) {
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('transaction aborted'));
  });
}

/**
 * Заполнение встроенной базы: при первом запуске — целиком, при каждом
 * последующем — добавляются только отсутствующие по имени позиции (новые
 * версии базы доезжают до старых установок). Пользовательские продукты,
 * изменения и удаления не затрагиваются, кроме точно совпадающих имён.
 */
async function seedIfNeeded() {
  const all = await getAll('products');
  const now = Date.now();
  const t = await tx(['products'], 'readwrite');
  const store = t.objectStore('products');
  if (all.length === 0) {
    SEED_PRODUCTS.forEach(([name, category, kcal, protein, fat, carbs], i) => {
      store.add({
        id: i + 1,
        name,
        category,
        kcal,
        protein,
        fat,
        carbs,
        isCustom: false,
        createdAt: now,
      });
    });
  } else {
    const names = new Set(all.map((p) => p.name));
    SEED_PRODUCTS.forEach(([name, category, kcal, protein, fat, carbs]) => {
      if (!names.has(name)) {
        store.add({ name, category, kcal, protein, fat, carbs, isCustom: false, createdAt: now });
      }
    });
  }
  await txDone(t);
}

/* ==================== Репозитории ==================== */

const repo = {
  async products() {
    const list = await getAll('products');
    return list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  },

  async findProductByName(name) {
    const target = name.trim().toLowerCase();
    const list = await getAll('products');
    return list.find((p) => p.name.trim().toLowerCase() === target) ?? null;
  },

  /** Добавление с дедупликацией по имени (как в Android: возвращает существующий). */
  async addProduct({ name, kcal, protein, fat, carbs }) {
    const trimmed = name.trim();
    const existing = await this.findProductByName(trimmed);
    if (existing) return { product: existing, existed: true };
    const id = await put('products', {
      name: trimmed,
      kcal,
      protein,
      fat,
      carbs,
      category: null,
      isCustom: true,
      createdAt: Date.now(),
    });
    return { product: { id, name: trimmed, kcal, protein, fat, carbs, category: null, isCustom: true }, existed: false };
  },

  async updateProduct(p) {
    const other = await this.findProductByName(p.name);
    if (other && other.id !== p.id) throw new Error('name-exists');
    await put('products', p);
    return p;
  },

  async deleteProduct(p) {
    await del('products', p.id);
  },

  /** Список рецептов с итогами (зеркало SQL-агрегации, LEFT JOIN по продуктам). */
  async recipeSummaries() {
    const [recipes, ings, products] = await Promise.all([
      getAll('recipes'),
      getAll('ingredients'),
      getAll('products'),
    ]);
    const pmap = new Map(products.map((p) => [p.id, p]));
    const byRecipe = new Map();
    for (const i of ings) {
      if (!byRecipe.has(i.recipeId)) byRecipe.set(i.recipeId, []);
      byRecipe.get(i.recipeId).push(i);
    }
    return recipes
      .map((r) => {
        const list = byRecipe.get(r.id) ?? [];
        let totalWeight = 0;
        const total = { ...N0 };
        for (const i of list) {
          totalWeight += i.grams;
          const p = pmap.get(i.productId);
          if (p) {
            const n = scaleN(productPer100(p), i.grams);
            total.kcal += n.kcal; total.protein += n.protein; total.fat += n.fat; total.carbs += n.carbs;
          }
        }
        return {
          recipe: r,
          ingredientCount: list.length,
          totalWeight,
          total,
          per100: per100N(total, totalWeight),
        };
      })
      .sort((a, b) => b.recipe.updatedAt - a.recipe.updatedAt);
  },

  /** Карточка рецепта: состав «продукт — граммы» (INNER JOIN: пропавшие продукты пропускаются). */
  async recipeDetail(id) {
    const [recipe, ings, products] = await Promise.all([
      getOne('recipes', id),
      getAll('ingredients'),
      getAll('products'),
    ]);
    if (!recipe) return null;
    const pmap = new Map(products.map((p) => [p.id, p]));
    const ingredients = ings
      .filter((i) => i.recipeId === id)
      .sort((a, b) => a.id - b.id)
      .map((i) => ({ product: pmap.get(i.productId), grams: i.grams }))
      .filter((x) => x.product);
    if (ingredients.length === 0) return null;
    return { id: recipe.id, name: recipe.name, servings: recipe.servings, ingredients };
  },

  /** Атомарное сохранение рецепта: рецепт + полная перезапись ингредиентов. */
  async saveRecipe(recipe, ingredients) {
    const t = await tx(['recipes', 'ingredients'], 'readwrite');
    const rStore = t.objectStore('recipes');
    const iStore = t.objectStore('ingredients');
    const now = Date.now();

    let recipeId = recipe.id;
    if (recipe.id) {
      recipeId = await new Promise((resolve, reject) => {
        const req = rStore.put({ ...recipe, updatedAt: now });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } else {
      recipeId = await new Promise((resolve, reject) => {
        const req = rStore.add({ ...recipe, createdAt: now, updatedAt: now });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    // удалить старые ингредиенты рецепта
    await new Promise((resolve, reject) => {
      const idx = iStore.index('recipeId');
      const req = idx.openCursor(recipeId);
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });

    for (const { productId, grams } of ingredients) {
      await new Promise((resolve, reject) => {
        const req = iStore.add({ recipeId, productId, grams });
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    }

    await txDone(t);
    return recipeId;
  },

  async deleteRecipe(id) {
    const t = await tx(['recipes', 'ingredients'], 'readwrite');
    const iStore = t.objectStore('ingredients');
    await new Promise((resolve, reject) => {
      const idx = iStore.index('recipeId');
      const req = idx.openCursor(id);
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const req = t.objectStore('recipes').delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    await txDone(t);
  },

  async logs() {
    const list = await getAll('logs');
    return list.sort((a, b) => b.loggedAt - a.loggedAt);
  },

  async addLog(entry) {
    return put('logs', entry);
  },

  async deleteLog(id) {
    return del('logs', id);
  },
};

/* ==================== Состояние UI ==================== */

const state = {
  stack: [{ name: 'recipes', params: {} }],
  recipes: [],
  products: [],
  logs: [],
  recipeQuery: '',
  productQuery: '',
  editor: null,   // {recipeId, name, servingsText, rows:[{productId,productName,gramsText,per100}], error}
  details: null,  // {recipeId, detail, composition}
  scroll: {},
};

const $app = document.getElementById('app');
const $overlay = document.getElementById('overlay-root');
const $toastRoot = document.getElementById('toast-root');

/* ==================== Навигация и рендер ==================== */

function current() {
  return state.stack[state.stack.length - 1];
}

async function navigate(name, params = {}) {
  state.scroll[current().name] = window.scrollY;
  state.stack.push({ name, params });
  await renderCurrent();
}

async function back() {
  if (state.stack.length <= 1) return;
  state.stack.pop();
  closeDialog();
  await renderCurrent();
}

async function renderCurrent() {
  const { name, params } = current();
  let html = '';
  if (name === 'recipes') html = await renderRecipes();
  else if (name === 'products') html = await renderProducts();
  else if (name === 'history') html = await renderHistory();
  else if (name === 'details') html = await renderDetails(params.id);
  else if (name === 'editor') html = await renderEditor(params.id ?? -1);
  $app.innerHTML = html;
  const saved = state.scroll[name];
  window.scrollTo(0, saved ?? 0);
}

/* ---------- общие фрагменты ---------- */

function bottomNav(selected) {
  const tabs = [
    ['recipes', 'Рецепты', 'restaurant'],
    ['products', 'Продукты', 'inventory'],
    ['history', 'История', 'history'],
  ];
  return `<nav class="bottom-nav">${tabs.map(([key, label, ic]) => `
    <button class="nav-item ${selected === key ? 'selected' : ''}" data-action="nav" data-tab="${key}">
      <span class="nav-icon">${icon(ic)}</span><span>${label}</span>
    </button>`).join('')}</nav>`;
}

function totalsCard({ totalWeight, total, per100, servings, big }) {
  const rows = [];
  if (totalWeight > 0) {
    rows.push(`<div class="totals-row"><span class="t-label">Вес блюда</span><span class="t-value">${fmtGrams(totalWeight)} г</span></div>`);
  }
  rows.push(`<div class="totals-row ${big ? 'big' : ''}"><span class="t-label">Всего в блюде</span><span class="t-value">${fmtKcal(total.kcal)} ккал · ${macrosLine(total)}</span></div>`);
  rows.push(`<div class="totals-row"><span class="t-label">на 100 г</span><span class="t-value">${fmtKcal(per100.kcal)} ккал · ${macrosLine(per100)}</span></div>`);
  if (servings > 0) {
    const per = divideN(total, servings);
    rows.push(`<div class="totals-row"><span class="t-label">На порцию (${servings})</span><span class="t-value">${fmtKcal(per.kcal)} ккал · ${macrosLine(per)}</span></div>`);
  }
  return `<div class="totals">${rows.join('')}</div>`;
}

/* ---------- экран: рецепты ---------- */

async function renderRecipes() {
  state.recipes = await repo.recipeSummaries();
  const q = state.recipeQuery.trim().toLowerCase();
  const items = state.recipes.filter((s) => !q || s.recipe.name.toLowerCase().includes(q));

  const list = items.length === 0
    ? (state.recipes.length === 0
      ? `<div class="empty">
           <div class="title">Пока нет рецептов</div>
           <div class="subtitle">Создайте рецепт — приложение посчитает калории и БЖУ по ингредиентам</div>
           <button class="btn" data-action="new-recipe">${icon('add')}Создать рецепт</button>
         </div>`
      : `<div class="empty"><div class="title">Ничего не найдено</div></div>`)
    : items.map((s) => `
      <div class="card tappable" data-action="open-details" data-id="${s.recipe.id}">
        <h3>${esc(s.recipe.name)}</h3>
        <div class="meta">${ingredientsPlural(s.ingredientCount)} · ${fmtGrams(s.totalWeight)} г</div>
        <div class="nut-line"><span class="kcal">${fmtKcal(s.total.kcal)} ккал</span><span class="macros">${macrosLine(s.total)}</span></div>
        <div class="nut-line"><span class="label">на 100 г</span><span class="macros">${fmtKcal(s.per100.kcal)} ккал · ${macrosLine(s.per100)}</span></div>
      </div>`).join('');

  return `
    <div class="top-bar">
      <h1>Мои рецепты</h1>
      <span class="count-chip">Рецептов: ${state.recipes.length}</span>
    </div>
    <div class="content">
      <div class="search-field">${icon('search')}<input type="search" placeholder="Поиск рецептов" value="${esc(state.recipeQuery)}" data-input="recipe-query" autocomplete="off"></div>
      <div id="recipes-list">${list}</div>
    </div>
    <button class="fab" data-action="new-recipe">${icon('add')}Создать рецепт</button>
    ${bottomNav('recipes')}`;
}

/* ---------- экран: продукты ---------- */

async function renderProducts() {
  state.products = await repo.products();
  const q = state.productQuery.trim().toLowerCase();
  const items = state.products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q),
  );

  const list = items.length === 0
    ? `<div class="empty"><div class="title">Продукты не найдены</div></div>`
    : items.map((p) => `
      <div class="row-item" data-action="product-form" data-id="${p.id}">
        <div class="grow">
          <div class="name">${esc(p.name)}${p.isCustom ? ' <span class="badge">Свой</span>' : ''}</div>
          <div class="sub">${fmtKcal(p.kcal)} ккал · ${macrosLine(productPer100(p))}${p.category ? ' · ' + esc(p.category) : ''}</div>
        </div>
      </div>`).join('');

  return `
    <div class="top-bar">
      <h1>База продуктов</h1>
      <span class="count-chip">Продуктов: ${state.products.length}</span>
    </div>
    <div class="content">
      <div class="search-field">${icon('search')}<input type="search" placeholder="Поиск продукта" value="${esc(state.productQuery)}" data-input="product-query" autocomplete="off"></div>
      <div id="products-list">${list}</div>
    </div>
    <button class="fab" data-action="new-product">${icon('add')}Добавить продукт</button>
    ${bottomNav('products')}`;
}

/* ---------- экран: история ---------- */

function dayLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diffDays === 0) return 'Сегодня';
  if (diffDays === 1) return 'Вчера';
  const opts = { day: 'numeric', month: 'long' };
  if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('ru-RU', opts);
}

async function renderHistory() {
  state.logs = await repo.logs();

  if (state.logs.length === 0) {
    return `
      <div class="top-bar"><h1>История</h1></div>
      <div class="content">
        <div class="empty">
          <div class="title">История пуста</div>
          <div class="subtitle">Отметьте приготовленное блюдо в карточке рецепта</div>
        </div>
      </div>
      ${bottomNav('history')}`;
  }

  // группировка по дням
  const days = [];
  for (const e of state.logs) {
    const key = new Date(e.loggedAt).toDateString();
    let day = days.find((d) => d.key === key);
    if (!day) {
      day = { key, ts: e.loggedAt, entries: [], total: { ...N0 } };
      days.push(day);
    }
    const n = scaleN({ kcal: e.kcalPer100, protein: e.proteinPer100, fat: e.fatPer100, carbs: e.carbsPer100 }, e.grams);
    day.entries.push({ ...e, nutrition: n });
    day.total.kcal += n.kcal; day.total.protein += n.protein; day.total.fat += n.fat; day.total.carbs += n.carbs;
  }

  const html = days.map((d) => {
    const time = new Date(d.ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const entries = d.entries.map((e) => `
      <div class="log-entry">
        <div class="grow">
          <div class="name">${esc(e.recipeName)}</div>
          <div class="sub">${time} · ${fmtGrams(e.grams)} г · ${fmtKcal(e.nutrition.kcal)} ккал · ${macrosLine(e.nutrition)}</div>
        </div>
        <button class="icon-btn" data-action="log-delete" data-id="${e.id}" aria-label="Удалить запись">${icon('close')}</button>
      </div>`).join('');
    return `
      <div class="day-header">
        <span class="day-name">${dayLabel(d.ts)}</span>
        <span class="day-total">Итого за день: ${fmtKcal(d.total.kcal)} ккал · ${macrosLine(d.total)}</span>
      </div>
      ${entries}`;
  }).join('');

  return `
    <div class="top-bar"><h1>История</h1></div>
    <div class="content">${html}</div>
    ${bottomNav('history')}`;
}

/* ---------- экран: детали рецепта ---------- */

async function renderDetails(id) {
  const detail = await repo.recipeDetail(id);
  if (!detail) {
    return `
      <div class="top-bar">
        <button class="icon-btn" data-action="back" aria-label="Назад">${icon('back')}</button>
        <h1>Рецепт</h1>
      </div>
      <div class="content"><div class="empty"><div class="title">Рецепт не найден</div></div></div>`;
  }
  const composition = analyze(detail.ingredients);
  state.details = { recipeId: id, detail, composition };

  const compRows = composition.lines.map((l) => `
    <div class="comp-row">
      <span class="c-name">${esc(l.product.name)}</span>
      <span class="c-grams">${fmtGrams(l.grams)} г</span>
      <span class="c-kcal">${fmtKcal(l.nutrition.kcal)} ккал</span>
    </div>`).join('');

  return `
    <div class="top-bar">
      <button class="icon-btn" data-action="back" aria-label="Назад">${icon('back')}</button>
      <h1>Рецепт</h1>
      <button class="icon-btn" data-action="edit-recipe" data-id="${id}" aria-label="Изменить">${icon('edit')}</button>
      <button class="icon-btn error" data-action="delete-recipe" data-id="${id}" aria-label="Удалить">${icon('trash')}</button>
    </div>
    <div class="content no-nav">
      <h2 style="margin:4px 4px 2px;font-size:24px;">${esc(detail.name)}</h2>
      ${detail.servings > 0 ? `<div class="meta" style="color:var(--on-surface-variant);font-size:14px;margin:0 4px 12px;">Порций: ${detail.servings}</div>` : '<div style="height:8px"></div>'}
      <div class="card">
        <div class="section-title" style="margin:0 0 6px;">Состав</div>
        ${compRows}
      </div>
      ${totalsCard({
        totalWeight: composition.totalWeight,
        total: composition.total,
        per100: composition.per100,
        servings: detail.servings,
        big: true,
      })}
      <button class="btn block" data-action="log-cook" data-id="${id}">${icon('history')}Отметить приготовление</button>
    </div>`;
}

/* ---------- экран: редактор рецепта ---------- */

function editorTotals() {
  const ed = state.editor;
  const rows = ed.rows.map((r) => ({ product: { kcal: r.per100.kcal, protein: r.per100.protein, fat: r.per100.fat, carbs: r.per100.carbs }, grams: parseNum(r.gramsText) ?? 0 }));
  const totalWeight = ed.rows.reduce((s, r) => s + Math.max(0, parseNum(r.gramsText) ?? 0), 0);
  const total = sumN(ed.rows.map((r) => scaleN(r.per100, parseNum(r.gramsText) ?? 0)));
  const servings = parseInt(ed.servingsText, 10) || 0;
  return totalsCard({
    totalWeight,
    total,
    per100: per100N(total, totalWeight),
    servings: servings > 0 ? servings : 0,
    big: false,
  }) + (rows.length ? '' : '');
}

async function renderEditor(id) {
  if (!state.editor || state.editor.recipeId !== id) {
    // загрузка существующего рецепта
    let base = { recipeId: id, name: '', servingsText: '', rows: [], error: null };
    if (id > 0) {
      const detail = await repo.recipeDetail(id);
      if (detail) {
        base.name = detail.name;
        base.servingsText = detail.servings > 0 ? String(detail.servings) : '';
        base.rows = detail.ingredients.map(({ product, grams }) => ({
          productId: product.id,
          productName: product.name,
          gramsText: trimNumber(grams),
          per100: productPer100(product),
        }));
      }
    }
    state.editor = base;
  }
  const ed = state.editor;

  const rowsHtml = ed.rows.map((r, i) => `
    <div class="ing-row">
      <span class="ing-name">${esc(r.productName)}</span>
      <input type="text" inputmode="decimal" value="${esc(r.gramsText)}" data-input="ing-grams" data-idx="${i}" aria-label="Масса, г">
      <span class="unit">г</span>
      <button class="icon-btn" data-action="remove-ing" data-idx="${i}" aria-label="Убрать ингредиент">${icon('close')}</button>
    </div>`).join('');

  return `
    <div class="top-bar">
      <button class="icon-btn" data-action="back" aria-label="Назад">${icon('back')}</button>
      <h1>${id > 0 ? 'Редактирование рецепта' : 'Новый рецепт'}</h1>
    </div>
    <div class="content no-nav">
      <div class="field">
        <label for="f-name">Название блюда</label>
        <input id="f-name" type="text" value="${esc(ed.name)}" placeholder="Например: Овсяноближан" data-input="recipe-name" autocomplete="off">
      </div>
      <div class="field">
        <label for="f-servings">Количество порций (необязательно)</label>
        <input id="f-servings" type="text" inputmode="numeric" maxlength="2" value="${esc(ed.servingsText)}" data-input="recipe-servings" autocomplete="off">
      </div>
      <div class="section-title">Ингредиенты ${ed.rows.length ? `· ${ed.rows.length}` : ''}</div>
      <div id="editor-rows">${rowsHtml}</div>
      <button class="btn filled-tonal block" data-action="add-ingredient">${icon('add')}Добавить ингредиент</button>
      <div id="editor-totals">${editorTotals()}</div>
      ${ed.error ? `<div class="form-error">${esc(ed.error)}</div>` : ''}
      <button class="btn block" data-action="save-recipe">Сохранить рецепт</button>
    </div>`;
}

async function saveEditor() {
  const ed = state.editor;
  ed.error = null;
  if (!ed.name.trim()) ed.error = 'Укажите название';
  else if (ed.rows.length === 0) ed.error = 'Добавьте хотя бы один ингредиент';
  else if (ed.rows.some((r) => { const g = parseNum(r.gramsText); return g === null || g <= 0; })) ed.error = 'Масса должна быть больше нуля';
  if (ed.error) {
    await renderCurrent();
    return;
  }
  const servings = parseInt(ed.servingsText, 10) || 0;
  await repo.saveRecipe(
    { id: ed.recipeId > 0 ? ed.recipeId : 0, name: ed.name.trim(), servings: servings > 0 ? servings : 0 },
    ed.rows.map((r) => ({ productId: r.productId, grams: parseNum(r.gramsText) ?? 0 })),
  );
  state.editor = null;
  await back();
}

/* ==================== Диалоги ==================== */

let dialogOpen = null;

function openDialog(html, { dismissible = true } = {}) {
  closeDialog();
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
  if (dismissible) {
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim) closeDialog();
    });
  }
  $overlay.appendChild(scrim);
  dialogOpen = scrim;
  return scrim;
}

function closeDialog() {
  if (dialogOpen) {
    dialogOpen.remove();
    dialogOpen = null;
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDialog();
});

function confirmDialog(title, message, confirmText = 'Удалить') {
  return new Promise((resolve) => {
    const scrim = openDialog(`
      <div class="dialog-title">${esc(title)}</div>
      <div class="dialog-body"><p>${esc(message)}</p></div>
      <div class="dialog-actions">
        <button class="btn text" data-action="dialog-cancel">Отмена</button>
        <button class="btn text error" data-action="dialog-confirm">${esc(confirmText)}</button>
      </div>`, { dismissible: false });
    scrim.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'dialog-confirm') { closeDialog(); resolve(true); }
      if (btn.dataset.action === 'dialog-cancel') { closeDialog(); resolve(false); }
    });
  });
}

/* ---------- выбор продукта ---------- */

async function openProductPicker(onSelect) {
  const products = await repo.products();
  const render = (query) => {
    const q = query.trim().toLowerCase();
    const filtered = q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
    const items = filtered.map((p) => `
      <button class="picker-item" data-action="picker-select" data-id="${p.id}">
        <div class="grow">
          <div class="p-name">${esc(p.name)}</div>
          <div class="p-sub">${fmtKcal(p.kcal)} ккал · ${macrosLine(productPer100(p))}</div>
        </div>
      </button>`).join('');
    return `
      <button class="picker-item new" data-action="picker-new">
        ${icon('add')}<span class="grow"><span class="p-name">Новый продукт</span></span>
      </button>
      <div class="search-field" style="margin:8px 0;">${icon('search')}<input type="search" id="picker-search" placeholder="Поиск продукта" value="${esc(query)}" data-input="picker-query" autocomplete="off"></div>
      <div class="picker-list">
        ${items || '<div class="empty" style="padding:24px;"><div class="subtitle">Ничего не найдено. Создайте свой продукт.</div></div>'}
      </div>`;
  };

  const scrim = openDialog(`
    <div class="dialog-title">Выберите продукт</div>
    <div class="dialog-body" id="picker-body">${render('')}</div>
    <div class="dialog-actions"><button class="btn text" data-action="dialog-close">Закрыть</button></div>`);

  scrim.addEventListener('input', (e) => {
    if (e.target.dataset.input === 'picker-query') {
      document.getElementById('picker-body').innerHTML = render(e.target.value);
      const search = document.getElementById('picker-search');
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  });

  scrim.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'picker-select') {
      const p = products.find((x) => x.id === Number(btn.dataset.id));
      if (p) { closeDialog(); onSelect(p); }
    } else if (btn.dataset.action === 'picker-new') {
      closeDialog();
      openProductForm(null, (saved) => onSelect(saved.product ?? saved));
    } else if (btn.dataset.action === 'dialog-close') {
      closeDialog();
    }
  });
}

/* ---------- форма продукта ---------- */

function openProductForm(initial, onSaved) {
  const values = initial
    ? { name: initial.name, kcal: trimNumber(initial.kcal), protein: trimNumber(initial.protein), fat: trimNumber(initial.fat), carbs: trimNumber(initial.carbs) }
    : { name: '', kcal: '', protein: '', fat: '', carbs: '' };

  const scrim = openDialog(`
    <div class="dialog-title">${initial ? 'Продукт' : 'Новый продукт'}</div>
    <div class="dialog-body">
      <div class="field"><label>Название</label><input type="text" data-field="name" value="${esc(values.name)}" autocomplete="off"></div>
      <div class="field"><label>Калории, ккал / 100 г</label><input type="text" inputmode="decimal" data-field="kcal" value="${esc(values.kcal)}"></div>
      <div class="field"><label>Белки, г / 100 г</label><input type="text" inputmode="decimal" data-field="protein" value="${esc(values.protein)}"></div>
      <div class="field"><label>Жиры, г / 100 г</label><input type="text" inputmode="decimal" data-field="fat" value="${esc(values.fat)}"></div>
      <div class="field"><label>Углеводы, г / 100 г</label><input type="text" inputmode="decimal" data-field="carbs" value="${esc(values.carbs)}"></div>
      <div class="form-error" id="product-error" style="display:none;"></div>
    </div>
    <div class="dialog-actions">
      ${initial ? `<button class="btn text error" data-action="product-delete">${icon('trash')}Удалить</button>` : ''}
      <span class="spacer"></span>
      <button class="btn text" data-action="dialog-close">Отмена</button>
      <button class="btn text" data-action="product-save">Сохранить</button>
    </div>`);

  const readField = (f) => scrim.querySelector(`[data-field="${f}"]`).value;

  scrim.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'dialog-close') {
      closeDialog();
      return;
    }

    if (action === 'product-delete' && initial) {
      const ok = await confirmDialog(
        'Удалить продукт?',
        `Продукт «${initial.name}» будет удалён из базы. В сохранённых рецептах он останется.`,
      );
      if (ok) {
        await repo.deleteProduct(initial);
        closeDialog();
        await renderCurrent();
        if (onSaved) onSaved(null);
      }
      return;
    }

    if (action === 'product-save') {
      const name = readField('name').trim();
      const nums = ['kcal', 'protein', 'fat', 'carbs'].map(readField).map(parseNum);
      const errEl = scrim.querySelector('#product-error');
      const showErr = (msg) => {
        errEl.textContent = msg;
        errEl.style.display = 'block';
      };
      if (!name) { showErr('Укажите название'); return; }
      if (nums.some((v) => v === null || v < 0)) {
        showErr('Проверьте числа: калории и БЖУ не могут быть отрицательными');
        return;
      }
      const [kcal, protein, fat, carbs] = nums;
      try {
        let result;
        if (initial) {
          const other = await repo.findProductByName(name);
          if (other && other.id !== initial.id) {
            showErr('Продукт с таким названием уже есть в базе');
            return;
          }
          const updated = { ...initial, name, kcal, protein, fat, carbs };
          await repo.updateProduct(updated);
          result = { product: updated, existed: false };
        } else {
          result = await repo.addProduct({ name, kcal, protein, fat, carbs });
        }
        closeDialog();
        await renderCurrent();
        if (result.existed) toast('Продукт с таким названием уже есть в базе — будут использованы его значения.');
        if (onSaved) onSaved(result);
      } catch (err) {
        showErr('Не удалось сохранить продукт');
      }
    }
  });
}

/* ---------- «сколько съели» ---------- */

async function openLogDialog(id) {
  const d = state.details;
  if (!d) return;
  const { detail, composition } = d;

  const scrim = openDialog(`
    <div class="dialog-title">Сколько съели?</div>
    <div class="dialog-body">
      <button class="choice selected" data-action="log-choice" data-choice="whole">
        <span class="c-icon">🍽</span><span class="grow">Всё блюдо (${fmtGrams(composition.totalWeight)} г)</span>
      </button>
      <button class="choice" data-action="log-choice" data-choice="custom">
        <span class="c-icon">⚖</span><span class="grow">Свои граммы</span>
        <input type="text" inputmode="decimal" id="log-grams" value="100" aria-label="Граммы">
      </button>
      <div class="form-error" id="log-error" style="display:none;"></div>
    </div>
    <div class="dialog-actions">
      <button class="btn text" data-action="dialog-close">Отмена</button>
      <button class="btn text" data-action="log-confirm">Записать в историю</button>
    </div>`);

  let choice = 'whole';

  scrim.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'log-choice') {
      choice = btn.dataset.choice;
      scrim.querySelectorAll('.choice').forEach((c) => c.classList.toggle('selected', c.dataset.choice === choice));
      if (choice === 'custom') scrim.querySelector('#log-grams').focus();
      return;
    }
    if (action === 'dialog-close') { closeDialog(); return; }

    if (action === 'log-confirm') {
      let grams = composition.totalWeight;
      if (choice === 'custom') {
        grams = parseNum(scrim.querySelector('#log-grams').value);
        if (grams === null || grams <= 0) {
          const errEl = scrim.querySelector('#log-error');
          errEl.textContent = 'Масса должна быть больше нуля';
          errEl.style.display = 'block';
          return;
        }
      }
      await repo.addLog({
        recipeId: detail.id,
        recipeName: detail.name,
        loggedAt: Date.now(),
        grams,
        kcalPer100: composition.per100.kcal,
        proteinPer100: composition.per100.protein,
        fatPer100: composition.per100.fat,
        carbsPer100: composition.per100.carbs,
      });
      closeDialog();
      toast(`Записано в историю: ${fmtKcal(scaleN(composition.per100, grams).kcal)} ккал`);
    }
  });
}

/* ==================== Тост ==================== */

let toastTimer = null;

function toast(text) {
  $toastRoot.innerHTML = `<div class="toast">${esc(text)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $toastRoot.innerHTML = ''; }, 3200);
}

/* ==================== Обработчики событий ==================== */

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id ? Number(el.dataset.id) : undefined;

  switch (action) {
    case 'nav':
      closeDialog();
      state.stack = [{ name: el.dataset.tab, params: {} }];
      await renderCurrent();
      break;

    case 'back':
      await back();
      break;

    case 'open-details':
    case 'edit-recipe':
      if (action === 'edit-recipe') state.editor = null;
      await navigate(action === 'edit-recipe' ? 'editor' : 'details', { id });
      break;

    case 'new-recipe':
      state.editor = null;
      await navigate('editor', { id: -1 });
      break;

    case 'delete-recipe': {
      const r = state.recipes.find((s) => s.recipe.id === id);
      const name = r ? r.recipe.name : '';
      const ok = await confirmDialog('Удалить рецепт?', `Рецепт «${name}» будет удалён. Записи в истории сохранятся.`);
      if (ok) {
        await repo.deleteRecipe(id);
        await back();
      }
      break;
    }

    case 'add-ingredient':
      openProductPicker((product) => {
        state.editor.rows.push({
          productId: product.id,
          productName: product.name,
          gramsText: '100',
          per100: productPer100(product),
        });
        renderCurrent();
      });
      break;

    case 'remove-ing': {
      const idx = Number(el.dataset.idx);
      state.editor.rows.splice(idx, 1);
      await renderCurrent();
      break;
    }

    case 'save-recipe':
      await saveEditor();
      break;

    case 'product-form':
      openProductForm(state.products.find((p) => p.id === id) ?? null, null);
      break;

    case 'new-product':
      openProductForm(null, null);
      break;

    case 'log-cook':
      openLogDialog(id);
      break;

    case 'log-delete': {
      const ok = await confirmDialog('Удалить запись?', 'Удалить эту запись из истории?');
      if (ok) {
        await repo.deleteLog(id);
        toast('Запись удалена');
        await renderCurrent();
      }
      break;
    }
  }
});

document.addEventListener('input', async (e) => {
  const el = e.target;
  const input = el.dataset.input;
  if (!input) return;

  if (input === 'recipe-query') {
    state.recipeQuery = el.value;
    const q = state.recipeQuery.trim().toLowerCase();
    const items = state.recipes.filter((s) => !q || s.recipe.name.toLowerCase().includes(q));
    const listEl = document.getElementById('recipes-list');
    if (listEl) {
      listEl.innerHTML = items.length === 0
        ? `<div class="empty"><div class="title">Ничего не найдено</div></div>`
        : items.map((s) => `
          <div class="card tappable" data-action="open-details" data-id="${s.recipe.id}">
            <h3>${esc(s.recipe.name)}</h3>
            <div class="meta">${ingredientsPlural(s.ingredientCount)} · ${fmtGrams(s.totalWeight)} г</div>
            <div class="nut-line"><span class="kcal">${fmtKcal(s.total.kcal)} ккал</span><span class="macros">${macrosLine(s.total)}</span></div>
            <div class="nut-line"><span class="label">на 100 г</span><span class="macros">${fmtKcal(s.per100.kcal)} ккал · ${macrosLine(s.per100)}</span></div>
          </div>`).join('');
    }
    return;
  }

  if (input === 'product-query') {
    state.productQuery = el.value;
    const q = state.productQuery.trim().toLowerCase();
    const items = state.products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q),
    );
    const listEl = document.getElementById('products-list');
    if (listEl) {
      listEl.innerHTML = items.length === 0
        ? `<div class="empty"><div class="title">Продукты не найдены</div></div>`
        : items.map((p) => `
          <div class="row-item" data-action="product-form" data-id="${p.id}">
            <div class="grow">
              <div class="name">${esc(p.name)}${p.isCustom ? ' <span class="badge">Свой</span>' : ''}</div>
              <div class="sub">${fmtKcal(p.kcal)} ккал · ${macrosLine(productPer100(p))}${p.category ? ' · ' + esc(p.category) : ''}</div>
            </div>
          </div>`).join('');
    }
    return;
  }

  if (input === 'recipe-name' && state.editor) {
    state.editor.name = el.value;
    return;
  }

  if (input === 'recipe-servings' && state.editor) {
    const filtered = el.value.replace(/\D/g, '').slice(0, 2);
    el.value = filtered;
    state.editor.servingsText = filtered;
    const totalsEl = document.getElementById('editor-totals');
    if (totalsEl) totalsEl.innerHTML = editorTotals();
    return;
  }

  if (input === 'ing-grams' && state.editor) {
    const idx = Number(el.dataset.idx);
    if (state.editor.rows[idx]) {
      state.editor.rows[idx].gramsText = el.value;
      const totalsEl = document.getElementById('editor-totals');
      if (totalsEl) totalsEl.innerHTML = editorTotals();
    }
    return;
  }
});

/* ==================== Запуск ==================== */

(async function init() {
  try {
    await openDB();
    await seedIfNeeded();
  } catch (e) {
    console.error('БД недоступна:', e);
  }
  await renderCurrent();
})();
