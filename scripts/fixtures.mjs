// Remet la base et le paiement à l'état initial, puis écrit contract/conformance/fixtures.json.
import { writeFileSync } from 'node:fs'
import { query } from './lib/sql.mjs'

const one = async (sql) => (await query(sql))[0]?.[0]
const column = async (sql) => (await query(sql)).map(([value]) => value)
const amount = (value) => value.replace(/^\./, '0.')
const VALID = "status = 'A' AND valid_until > '2030-01-01'"

export async function reset() {
  const [[expiredToken, staleCartToken]] = await query('EXEC bench.Reset')
  await fetch(`${process.env.PAYMENT_URL ?? 'http://localhost:5100'}/reset`, { method: 'POST' })
  return { expiredToken, staleCartToken }
}

export async function writeFixtures() {
  const tokens = await reset()
  const names = async (lang) => (await query(`SELECT category_id, name FROM app.category WHERE lang = N'${lang}' ORDER BY category_id`))
    .map(([id, name]) => ({ id: +id, name }))
  const catalogs = { catalogTotals: {}, visibleProductIds: {}, hiddenProductIds: {} }
  for (const id of [1, 2, 3, 4]) {
    const visible = `SELECT p.product_id FROM legacy.product p JOIN legacy.catalog_category c ON c.category_id = p.category_id AND c.catalog_id = ${id} WHERE p.is_active = 'Y'`
    catalogs.catalogTotals[id] = +(await one(`SELECT COUNT(*) FROM (${visible}) v`))
    catalogs.visibleProductIds[id] = (await column(`SELECT TOP 20 product_id FROM (${visible}) v WHERE product_id > 12 ORDER BY product_id`)).map(Number)
    // Le catalogue 1 voit tout : seul un produit retiré y est caché.
    catalogs.hiddenProductIds[id] = (await column(`SELECT TOP 20 product_id FROM legacy.product
      WHERE product_id NOT IN (${visible}) AND is_active = '${id === 1 ? 'N' : 'Y'}' ORDER BY product_id`)).map(Number)
  }
  const fixtures = {
    cards: (await query('SELECT card_code, balance, catalog_id FROM bench.card_pool WHERE n <= 60 ORDER BY n'))
      .map(([code, balance, catalogId]) => ({ code, balance: amount(balance), catalogId: +catalogId })),
    fiftyCards: await column('SELECT card_code FROM legacy.card WHERE card_id BETWEEN 100010 AND 100400 AND card_id % 10 = 0 ORDER BY card_id'),
    emptyCards: await column(`SELECT card_code FROM legacy.card WHERE card_id BETWEEN 100000 AND 100400 AND card_id % 10 = 1 AND balance = 0 AND ${VALID} ORDER BY card_id`),
    inactiveCode: await one("SELECT TOP 1 card_code FROM legacy.card WHERE status = 'I' AND valid_until > '2030-01-01' AND balance > 0 ORDER BY card_id"),
    expiredCode: await one("SELECT TOP 1 card_code FROM legacy.card WHERE status = 'A' AND valid_until < '2025-01-01' AND card_id > 3000 ORDER BY card_id"),
    duplicateCardCode: await one('SELECT card_code FROM legacy.card WHERE card_id = 10'),
    duplicateVoucherCode: await one(`SELECT TOP 1 a.sale_code FROM legacy.sale_registry a WHERE a.sale_id > 5940000 AND ${VALID} ORDER BY a.sale_id`),
    datedCard: { code: await one('SELECT card_code FROM legacy.card WHERE card_id = 100410'), validDate: '2027-01-15', invalidDate: '2027-12-01' },
    vouchers: await column('SELECT sale_code FROM bench.voucher_pool WHERE n <= 60 ORDER BY n'),
    // Un bon du catalogue 2, qui cache des produits ; jamais réservé par la suite.
    catalogVoucher: { code: await one('SELECT TOP 1 sale_code FROM bench.voucher_pool WHERE n > 60 AND catalog_id = 2 ORDER BY n'), catalogId: 2 },
    usedVoucherCode: await one("SELECT TOP 1 sale_code FROM legacy.sale_registry WHERE sale_id > 700000 AND kind = 'V' AND status = 'U' AND valid_until > '2030-01-01' ORDER BY sale_id"),
    noCodeVoucherCode: await one("SELECT TOP 1 sale_code FROM legacy.sale_registry WHERE sale_id BETWEEN 600000 AND 601000 AND batch_code = 'B041'"),
    bookingDate: '2027-06-15',
    bookingInvalidDate: '2099-06-15',
    ...tokens,
    categories: { fr: await names('fr'), en: await names('en') },
    ...catalogs,
  }
  writeFileSync(new URL('../contract/conformance/fixtures.json', import.meta.url), JSON.stringify(fixtures, null, 2) + '\n')
  return fixtures
}

if (import.meta.main) {
  const fixtures = await writeFixtures()
  console.log(`fixtures.json : ${fixtures.cards.length} cartes, ${fixtures.fiftyCards.length} à 50,00, ${fixtures.emptyCards.length} vides, ${fixtures.vouchers.length} bons`)
}
