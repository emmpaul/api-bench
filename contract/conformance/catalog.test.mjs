import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import {
  api, expectError, expectStatus, fixtures, openSession, query, RESERVED_NAMES,
} from './support.mjs';

// Deux catalogues A et B, et un produit visible dans A mais pas dans B.
const { cardA, cardB, onlyInA } = findCatalogPair();
let tokenA;
let tokenB;

function findCatalogPair() {
  const byCatalog = new Map(fixtures.cards.map((card) => [String(card.catalogId), card]));
  for (const [catalogA, cardOfA] of byCatalog) {
    for (const [catalogB, cardOfB] of byCatalog) {
      const hiddenInB = new Set(fixtures.hiddenProductIds[catalogB]);
      const productId = fixtures.visibleProductIds[catalogA].find((id) => hiddenInB.has(id));
      if (productId !== undefined) return { cardA: cardOfA, cardB: cardOfB, onlyInA: productId };
    }
  }
  throw new Error('fixtures.json : aucun produit visible dans un catalogue et caché dans un autre.');
}

before(async () => {
  tokenA = await openSession(cardA.code);
  tokenB = await openSession(cardB.code);
});

const listProducts = async (token, params) =>
  expectStatus(await api('GET', `/products?${query(params)}`, { token }), 200);

const reservedIds = async (params) => {
  const page = await listProducts(tokenA, { q: 'Conformité', ...params });
  return page.items.map((item) => item.id);
};

// --- Catégories ---

test('GET /categories : toutes les catégories, triées par id, en français par défaut', async () => {
  assert.ok(fixtures.categories.fr.length >= 2);
  assert.deepEqual(expectStatus(await api('GET', '/categories'), 200), { items: fixtures.categories.fr });
  assert.deepEqual(expectStatus(await api('GET', '/categories?lang=fr'), 200), { items: fixtures.categories.fr });
});

test('GET /categories?lang=en', async () => {
  assert.notDeepEqual(fixtures.categories.en, fixtures.categories.fr);
  assert.deepEqual(expectStatus(await api('GET', '/categories?lang=en'), 200), { items: fixtures.categories.en });
});

test('GET /categories : langue inconnue', async () => {
  expectError(await api('GET', '/categories?lang=de'), 400, 'invalid_request');
});

// --- Liste ---

test('la liste a la forme du contrat, prix en chaîne', async () => {
  const page = await listProducts(tokenA, { q: 'Conformité', sort: 'price', pageSize: '3', page: '4' });
  assert.deepEqual(page, {
    items: [
      { id: 10, name: 'Conformité Jasmin', categoryId: 2, regionId: 2, supplier: 'Fournisseur Conformité', price: '57.25' },
      { id: 4, name: 'Conformité Banane 50 zeste', categoryId: 1, regionId: 2, supplier: 'Fournisseur Conformité', price: '99.99' },
      { id: 6, name: 'Conformité Eau Dune sel', categoryId: 1, regionId: 2, supplier: 'Fournisseur Conformité', price: '1234.56' },
    ],
    page: 4,
    pageSize: 3,
    total: 12,
  });
});

test('tri par nom par défaut, égalités départagées par id', async () => {
  assert.deepEqual(await reservedIds({}), [2, 4, 3, 5, 6, 1, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(await reservedIds({ sort: 'name' }), [2, 4, 3, 5, 6, 1, 7, 8, 9, 10, 11, 12]);
});

test('tri par prix croissant et décroissant, égalités toujours par id croissant', async () => {
  assert.deepEqual(await reservedIds({ sort: 'price' }), [3, 9, 5, 2, 11, 12, 1, 7, 8, 10, 4, 6]);
  assert.deepEqual(await reservedIds({ sort: '-price' }), [6, 4, 10, 8, 7, 1, 2, 11, 12, 5, 9, 3]);
});

test('pagination : pages pleines, dernière page, page au-delà de la fin', async () => {
  const pages = [];
  for (const page of ['1', '2', '3', '4']) {
    const body = await listProducts(tokenA, { q: 'Conformité', pageSize: '5', page });
    assert.equal(body.total, 12);
    assert.equal(body.pageSize, 5);
    pages.push(body.items.map((item) => item.id));
  }
  assert.deepEqual(pages, [[2, 4, 3, 5, 6], [1, 7, 8, 9, 10], [11, 12], []]);
});

test('page 1 et 24 éléments par défaut, 100 au plus', async () => {
  const byDefault = expectStatus(await api('GET', '/products', { token: tokenA }), 200);
  assert.equal(byDefault.page, 1);
  assert.equal(byDefault.pageSize, 24);
  assert.equal(byDefault.items.length, 24);
  const largest = await listProducts(tokenA, { pageSize: '100' });
  assert.equal(largest.pageSize, 100);
  assert.equal(largest.items.length, 100);
});

test('filtres par catégorie, région et prix, bornes comprises', async () => {
  assert.deepEqual(await reservedIds({ sort: 'price', category: '2' }), [9, 11, 12, 7, 8, 10]);
  assert.deepEqual(await reservedIds({ sort: 'price', region: '1' }), [3, 9, 5, 11, 1, 7]);
  assert.deepEqual(await reservedIds({ sort: 'price', category: '1', region: '2' }), [2, 4, 6]);
  assert.deepEqual(await reservedIds({ sort: 'price', minPrice: '4.00', maxPrice: '20' }), [2, 11, 12, 1, 7]);
  assert.deepEqual(await reservedIds({ sort: 'price', minPrice: '99.99' }), [4, 6]);
  assert.deepEqual(await reservedIds({ sort: 'price', maxPrice: '0.4' }), [3, 9, 5]);
  assert.deepEqual(await reservedIds({ minPrice: '20', maxPrice: '4' }), []);
});

test('%, _ et [ sont littéraux dans q, et une apostrophe ne casse rien', async () => {
  const idsFor = async (q) => (await listProducts(tokenA, { q })).items.map((item) => item.id);
  assert.deepEqual(await idsFor('50% zeste'), [3]);
  assert.deepEqual(await idsFor('Dune_sel'), [5]);
  assert.deepEqual(await idsFor('Conformité Gelée [abc]'), [7]);
  assert.deepEqual(await idsFor('Conformité [FGH]'), []);
  assert.deepEqual(await idsFor("Conformité' OR 1=1 --"), []);
});

test('lang=en traduit les noms et la recherche porte sur la langue demandée', async () => {
  const english = await listProducts(tokenA, { q: 'Compliance', lang: 'en', sort: 'price', pageSize: '2' });
  assert.equal(english.total, 12);
  assert.deepEqual(english.items.map((item) => item.name), ['Compliance Lemon 50% zest', 'Compliance Ivory']);
  assert.equal((await listProducts(tokenA, { q: 'Compliance' })).total, 0);
});

test('paramètres invalides de la liste', async () => {
  const invalidQueries = [
    'lang=de', 'lang=', 'category=abc', 'category=0', 'category=-1', 'category=1.5', 'category=2147483648',
    'region=abc', 'region=0', 'minPrice=abc', 'minPrice=-1', 'minPrice=1.234', 'minPrice=1e2', 'minPrice=10000000000',
    'maxPrice=abc', 'maxPrice=-1', 'maxPrice=1.234', 'maxPrice=1%2C50', 'maxPrice=10000000000.00',
    'q=', `q=${'a'.repeat(51)}`, 'sort=foo', 'sort=-name', 'sort=',
    'page=0', 'page=-1', 'page=abc', 'page=1.5', 'pageSize=0', 'pageSize=101', 'pageSize=abc',
  ];
  for (const invalid of invalidQueries) {
    expectError(await api('GET', `/products?${invalid}`, { token: tokenA }), 400, 'invalid_request');
  }
  assert.equal((await listProducts(tokenA, { q: 'a'.repeat(50) })).total, 0);
});

test('un paramètre inconnu est ignoré, le plus grand prix permis est accepté', async () => {
  assert.deepEqual(await reservedIds({ sort: 'price', inconnu: '1', maxPrice: '9999999999.99', category: '1' }), [3, 5, 2, 1, 4, 6]);
});

// --- Visibilité par catalogue ---

async function walkCatalog(token) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const body = await listProducts(token, { sort: 'price', pageSize: '100', page: String(page) });
    items.push(...body.items);
    if (body.items.length < 100) return { items, total: body.total };
  }
}

const cents = (amount) => {
  assert.match(amount, /^(0|[1-9]\d*)\.\d{2}$/);
  return BigInt(amount.replace('.', ''));
};

// A puis B, avec les mêmes URL : un cache dont la clé oublie le catalogue échoue ici.
for (const [label, card, token] of [['A', cardA, () => tokenA], ['B', cardB, () => tokenB]]) {
  test(`catalogue ${label} : parcours complet, ses produits et seulement les siens`, async () => {
    const { items, total } = await walkCatalog(token());
    const expectedTotal = fixtures.catalogTotals[card.catalogId];
    assert.equal(total, expectedTotal);
    assert.equal(items.length, expectedTotal);

    const ids = new Set(items.map((item) => item.id));
    assert.equal(ids.size, expectedTotal, 'un produit apparaît deux fois');
    const visible = fixtures.visibleProductIds[card.catalogId];
    const hidden = fixtures.hiddenProductIds[card.catalogId];
    assert.ok(visible.length > 0);
    assert.deepEqual(visible.filter((id) => !ids.has(id)), []);
    assert.deepEqual(hidden.filter((id) => ids.has(id)), []);

    for (let i = 1; i < items.length; i += 1) {
      const [previous, current] = [items[i - 1], items[i]];
      const gap = cents(current.price) - cents(previous.price);
      assert.ok(gap > 0n || (gap === 0n && current.id > previous.id), `ordre : ${previous.id} puis ${current.id}`);
    }
  });
}

test('une session de bon voit les produits de son propre catalogue', async () => {
  const { code, catalogId } = fixtures.catalogVoucher;
  const { items, total } = await walkCatalog(await openSession(code));
  assert.equal(total, fixtures.catalogTotals[catalogId]);
  const ids = new Set(items.map((item) => item.id));
  assert.equal(ids.size, fixtures.catalogTotals[catalogId]);
  assert.ok(fixtures.hiddenProductIds[catalogId].length > 0);
  assert.deepEqual(fixtures.visibleProductIds[catalogId].filter((id) => !ids.has(id)), []);
  assert.deepEqual(fixtures.hiddenProductIds[catalogId].filter((id) => ids.has(id)), []);
});

// --- Détail ---

test('GET /products/{id} : élément de la liste plus la description', async () => {
  assert.deepEqual(expectStatus(await api('GET', '/products/7', { token: tokenA }), 200), {
    id: 7,
    name: 'Conformité Gelée [abc] rose',
    description: 'Description de conformité 7',
    categoryId: 2,
    regionId: 1,
    supplier: 'Fournisseur Conformité',
    price: '20.00',
  });
  const english = expectStatus(await api('GET', '/products/7?lang=en', { token: tokenA }), 200);
  assert.equal(english.name, 'Compliance Jelly [abc] pink');
  assert.equal(english.description, 'Compliance description 7');
});

test('GET /products/{id} : les douze produits réservés sont dans les deux catalogues', async () => {
  assert.equal(Object.keys(RESERVED_NAMES).length, 12);
  for (const [id, name] of Object.entries(RESERVED_NAMES)) {
    for (const token of [tokenA, tokenB]) {
      assert.equal(expectStatus(await api('GET', `/products/${id}`, { token }), 200).name, name);
    }
  }
});

test('GET /products/{id} : produit inconnu, ou hors du catalogue de la session', async () => {
  expectError(await api('GET', '/products/2147483647', { token: tokenA }), 404, 'product_not_found');
  assert.equal(expectStatus(await api('GET', `/products/${onlyInA}`, { token: tokenA }), 200).id, onlyInA);
  expectError(await api('GET', `/products/${onlyInA}`, { token: tokenB }), 404, 'product_not_found');
});

test('GET /products/{id} : id ou langue invalide', async () => {
  for (const path of ['/products/abc', '/products/0', '/products/-1', '/products/1.5', '/products/2147483648', '/products/1?lang=de']) {
    expectError(await api('GET', path, { token: tokenA }), 400, 'invalid_request');
  }
});
