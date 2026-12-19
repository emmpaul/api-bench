// Droits, procédure legacy, règles des procédures et vérifications. Remet la base à l'état initial.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout } from 'node:timers/promises'
import { query, runFile, runSql } from '../../scripts/lib/sql.mjs'

const asApi = { user: 'bench_api' }
const enter = async (code, client = `t-${Math.random()}`) => {
  const [[outcome, token, kind, balance]] = await query(`EXEC app.EnterCode '${code}', '${client}'`, asApi)
  return { outcome, token, kind, balance }
}
const card = async (balance) => (await query(`SELECT TOP 1 card_code, card_id FROM legacy.card c WHERE balance = ${balance} AND status = 'A'
  AND valid_until > '2030-01-01' AND NOT EXISTS (SELECT 1 FROM legacy.card_movement m WHERE m.card_id = c.card_id)
  AND NOT EXISTS (SELECT 1 FROM app.session s WHERE s.card_id = c.card_id) ORDER BY card_id`))[0]
const balanceOf = async (id) => (await query(`SELECT balance FROM legacy.card WHERE card_id = ${id}`))[0][0]
const violations = async () => (await query('EXEC bench.CheckInvariants')).map(([rule]) => rule)

before(() => runSql('EXEC bench.Reset'))
after(() => runSql('EXEC bench.Reset'))

for (const object of ['legacy.card', 'legacy.sale_registry', 'app.session', 'app.sale_code', 'bench.card_baseline']) {
  test(`le compte des API ne peut pas lire ${object}`, () =>
    assert.rejects(query(`SELECT TOP 1 * FROM ${object}`, asApi), /Msg 229.*|SELECT permission was denied/s))
}
test('le compte des API ne peut ni écrire dans une vieille table ni lancer un outil du banc', async () => {
  await assert.rejects(runSql('UPDATE legacy.card SET balance = 999 WHERE card_id = 10', asApi), /permission was denied/)
  await assert.rejects(runSql('EXEC bench.Reset', asApi), /permission was denied/)
})
test('le compte des API lit ses trois vues', async () => {
  assert.deepEqual(await query("SELECT price FROM app.product WHERE catalog_id = 1 AND lang = N'fr' AND product_id = 1", asApi), [['12.00']])
  assert.deepEqual(await query('SELECT tax_code, rate FROM app.tax_rate ORDER BY position', asApi), [['T1', '.06000'], ['T2', '.08875']])
  assert.deepEqual(await query("SELECT COUNT(*) FROM app.category WHERE lang = N'fr'", asApi), [['40']])
})

test('la procédure legacy écrit encore dans product, quelle que soit la variante', async () => {
  for (const variant of ['a', 'b', 'c']) {
    await runFile(`variants/${variant}.sql`)
    await runSql('EXEC legacy.UpdateProductPrice 7, 21.50')
    assert.deepEqual(await query('SELECT base_price FROM legacy.product WHERE product_id = 7'), [['21.50']], variant)
    await runSql('EXEC legacy.UpdateProductPrice 7, 20.00')
    assert.deepEqual(await query(`SELECT COUNT(*) FROM sys.indexes i JOIN sys.objects o ON o.object_id = i.object_id
      WHERE (o.schema_id = SCHEMA_ID('legacy') AND i.has_filter = 1) OR (o.type = 'V' AND i.index_id > 0)`), [['0']], variant)
  }
  await runFile('variants/a.sql')
})
test("témoin : un index filtré sur product fait échouer cette procédure", async () => {
  await runSql("CREATE INDEX ix_bench_filtered ON legacy.product (category_id) WHERE is_active = 'Y'")
  try {
    await assert.rejects(runSql('EXEC legacy.UpdateProductPrice 7, 21.50'), /QUOTED_IDENTIFIER/)
  } finally {
    await runSql('DROP INDEX ix_bench_filtered ON legacy.product')
  }
})

test('un code inconnu, inactif ou en double est refusé', async () => {
  const [[duplicateCard]] = await query('SELECT card_code FROM legacy.card WHERE card_id = 10')
  const [[inactive]] = await query("SELECT TOP 1 card_code FROM legacy.card WHERE status = 'I' ORDER BY card_id")
  for (const code of ['INCONNU', duplicateCard, inactive]) assert.equal((await enter(code)).outcome, 'refused')
})
test('onzième essai raté du même client, sixième du même code : limité', async () => {
  const byClient = []
  for (let i = 0; i < 11; i++) byClient.push((await enter(`INCONNU-${i}`, 'robot')).outcome)
  assert.deepEqual(byClient, [...Array(10).fill('refused'), 'limited'])
  const byCode = []
  for (let i = 0; i < 6; i++) byCode.push((await enter('MEME-CODE')).outcome)
  assert.deepEqual(byCode, [...Array(5).fill('refused'), 'limited'])
})

test('hold : le solde baisse, revient si la commande est rendue, et la tentative se rejoue', async () => {
  const [code, id] = await card('50.00')
  const { token } = await enter(code)
  await runSql(`EXEC app.SaveCart '${token}', N'[{"productId":7,"quantity":3}]'`, asApi)
  const [[outcome, number, status, credit]] = await query(`EXEC app.HoldOrder '${token}', 'attempt-1'`, asApi)
  // 60.00 + 3.60 + 5.33 (5.325 arrondi) = 68.93 ; moins 50.00 = 18.93
  assert.deepEqual([outcome, status, credit], ['held', 'pending', '18.93'])
  assert.equal(await balanceOf(id), '.00')
  assert.deepEqual(await query(`EXEC app.HoldOrder '${token}', 'attempt-1'`, asApi), [['replay', number, 'pending', '18.93']])
  assert.deepEqual(await query(`EXEC app.ConfirmOrder '${number}', 'ch', 18.92`, asApi), [['amount_mismatch']])
  assert.deepEqual(await query(`EXEC app.ReleaseOrder '${number}'`, asApi), [['released']])
  assert.deepEqual(await query(`EXEC app.ReleaseOrder '${number}'`, asApi), [['released']])
  assert.equal(await balanceOf(id), '50.00')
  assert.deepEqual(await query(`EXEC app.ConfirmOrder '${number}', 'ch', 18.93`, asApi), [['not_pending']])
})
test('un jeton valide suivi de caractères en trop est inconnu', async () => {
  const [code] = await card('50.00')
  const { token } = await enter(code)
  assert.equal((await query(`EXEC app.GetBalance '${token}'`, asApi))[0][0], 'ok')
  assert.equal((await query(`EXEC app.GetBalance '${token}x'`, asApi))[0][0], 'unknown_session')
  assert.equal((await query(`EXEC app.GetReceipt '${token}x', 'W1'`, asApi))[0][0], 'unknown_session')
})
test('deux paniers de la même session passent l\'un après l\'autre, sans interblocage possible', async () => {
  const [code] = await card('50.00')
  const { token } = await enter(code)
  const save = `EXEC app.SaveCart '${token}', N'[{"productId":7,"quantity":1}]'`
  const otherCart = runSql(`BEGIN TRAN; SELECT session_id FROM app.session WITH (UPDLOCK, ROWLOCK)
    WHERE session_id = (SELECT session_id FROM app.session WHERE token_hash = HASHBYTES('SHA2_256', '${token}')); WAITFOR DELAY '00:00:02'; COMMIT;`)
  await setTimeout(700)
  await assert.rejects(runSql(`SET LOCK_TIMEOUT 200; ${save}`, asApi), /Msg 1222/)
  await otherCart
  assert.deepEqual(await query(save, asApi), [['ok']])
})
test('lock : refuse de travailler sans transaction', () =>
  assert.rejects(runSql("EXEC app.LockOrder 'x', 'attempt-1'", asApi), /LockOrder exige une transaction/))
test('lock : débite et confirme dans la transaction de l\'appelant', async () => {
  const [code, id] = await card('50.00')
  const { token } = await enter(code)
  await runSql(`EXEC app.SaveCart '${token}', N'[{"productId":2,"quantity":1}]'`, asApi)
  await runSql(`DECLARE @t TABLE (o varchar(20), n varchar(20), s varchar(10), c decimal(12,2)); BEGIN TRAN;
    INSERT @t EXEC app.LockOrder '${token}', 'attempt-1'; DECLARE @n varchar(20) = (SELECT n FROM @t);
    EXEC app.FinishLockedOrder @n, 1; COMMIT;`, asApi)
  // 4.00 + 0.24 + 0.36 (0.355 arrondi) = 4.60
  assert.equal(await balanceOf(id), '45.40')
})
test('vingt réservations simultanées du même bon : une seule réussit', async () => {
  const [[code]] = await query('SELECT sale_code FROM bench.voucher_pool WHERE n = 900')
  const tokens = []
  for (let i = 0; i < 20; i++) tokens.push((await enter(code)).token)
  const outcomes = (await Promise.all(tokens.map((token) => query(`EXEC app.BookVoucher '${token}'`, asApi)))).map(([[outcome]]) => outcome)
  assert.equal(outcomes.filter((outcome) => outcome === 'booked').length, 1)
  assert.equal(outcomes.filter((outcome) => outcome === 'already_booked').length, 19)
})

test('les vérifications passent sur un état juste et voient chaque faute', async () => {
  assert.deepEqual(await violations(), [])
  const broken = async (sql, undo) => { await runSql(sql); try { return await violations() } finally { await runSql(undo) } }
  assert.deepEqual(await broken('UPDATE legacy.card SET balance = balance - 1 WHERE card_id = 100010', 'UPDATE legacy.card SET balance = balance + 1 WHERE card_id = 100010'),
    ['solde sans débit correspondant'])
  assert.deepEqual(await broken("INSERT bench.charge VALUES ('W9999999999', 5, 'approved', 'x')", 'TRUNCATE TABLE bench.charge'),
    ['encaissement sans commande confirmée'])
  assert.deepEqual(await broken("UPDATE app.open_order SET credit_amount = 1, gift_amount = gift_amount - 1 WHERE status = 'confirmed'",
    "UPDATE app.open_order SET credit_amount = 0, gift_amount = gift_amount + 1 WHERE status = 'confirmed'"),
    ['commande confirmée sans encaissement exact', 'débit web différent de la commande'])
  assert.deepEqual(await broken("UPDATE TOP (1) legacy.supplier_code SET status = 'U' WHERE status = 'F'", "UPDATE legacy.supplier_code SET status = 'F' WHERE status = 'U' AND booking_number IS NULL"),
    ['réservation et code fournisseur en désaccord'])
})
