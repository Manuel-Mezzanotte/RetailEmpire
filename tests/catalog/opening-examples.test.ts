// Gli esempi delle pagine della cassa, dell'apertura e dei soldi (docs/tecnica/formati.md, 6): i numeri tornano con i documenti, con il catalogo e fra
// loro. I nomi delle prove non hanno codici di regole: le pagine vere, che le riempiono allo stesso modo, sono ancora da costruire.
import assert from 'node:assert/strict'
import test from 'node:test'
import { SYMBOLS, getFurniture, getGoods, getProduct, getStructure } from '@/catalog'
import { margin } from '@/shared/money'
import { COMPANY_TINTS } from '@/shared/tints'
import { EXAMPLES, FakeShop, PAGES, readPage, type Examples } from '@/stand-in/rules'
import { format, sayCard, sayReason } from '@/text'
import { GAME } from './fake-wire'

const MINUTE = 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const { prices, account, ledger, level, wall, sign } = EXAMPLES, { checkout, opening, skipped, tasks } = PAGES
const { hour, clock, fullMoney } = format.it
/** Lo spazio che non va a capo si legge come uno normale. */
const euros = (cents: number): string => fullMoney(cents).replaceAll('\u00a0', ' ')
const dayOf = (at: number): number => Math.floor(at / DAY) + 1
const sum = (numbers: readonly number[]): number => numbers.reduce((all, one) => all + one, 0)

test('formati.md, 6: con l’esempio acceso ogni pagina della cassa, dell’apertura, dei soldi e dell’edificio dà il suo, pieno o vuoto', () => {
  const shop = new FakeShop(GAME)
  for (const page of ['checkout', 'opening', 'skipped', 'prices', 'account', 'ledger', 'level', 'wall', 'sign', 'tasks'] as const) {
    const { full, empty }: Examples = page === 'checkout' ? checkout : page === 'opening' ? opening : page === 'skipped' ? skipped : page === 'tasks' ? tasks : EXAMPLES[page]
    assert.deepEqual((['full', 'empty'] as const).map((which) => readPage(shop, { page }, which)), [full, empty])
    assert.deepEqual([full.page, empty.page], [page, page])
  }
})

test('formati.md, 6: la scheda di una vetrata comprata ne rende l’80%, quella dell’unico ingresso dice perché non si toglie', () => {
  for (const { piece, width, back, can } of [wall.full, wall.empty]) {
    assert.equal(width, getStructure(piece).width)
    assert.deepEqual([can.change, can.move], [null, null])
    assert.ok(back === 0 || back * 5 === getStructure(piece).price * 4)
  }
  const why = wall.empty.can.remove
  assert.ok(why && why.code !== 'impossible')
  assert.deepEqual([wall.full.can.remove, sayReason(why, 'it')], [null, 'Serve almeno un ingresso'])
})

test('formati.md, 6: l’insegna ha due colori aziendali diversi, e un nome da 24 o da 2 caratteri', () => {
  for (const { main, second, symbol } of [sign.full, sign.empty]) {
    assert.ok(main !== second && [main, second].every((tint) => (COMPANY_TINTS as readonly number[]).includes(tint)))
    assert.ok(symbol >= 0 && symbol < SYMBOLS)
  }
  assert.deepEqual([sign.full.name.length, sign.empty.name.length], [24, 2])
})

test('formati.md, 6: la scheda della cassa ha le buste, la fila e che cosa si può fare', () => {
  const { space, price } = getFurniture(checkout.full.model), said = [checkout.full, checkout.empty].map(({ says }) => sayCard(says, 'it'))
  assert.deepEqual(said, ['Non serve nessuno: 3 clienti aspettano.', 'Qui mancano le buste di carta.'])
  for (const { shelves: [bags, ...others], waiting, waited, paid, resale, can } of [checkout.full, checkout.empty]) {
    assert.deepEqual([others.length, bags.product, bags.label, bags.holds, bags.missing], [0, 'paper-bags', 'paper-bags', Math.floor(space / getGoods('paper-bags').size), bags.units === 0])
    assert.deepEqual([paid, resale], [price, (price * 3) / 10])
    // chi aspetta ha un'attesa, e finché c'è una fila la cassa resta dov'è (CO-68)
    assert.equal(waited !== null && waited >= MINUTE && waited % MINUTE === 0, waiting > 0)
    assert.deepEqual([can.move, can.sell].map((why) => why?.code), waiting > 0 ? ['use.queue', 'use.queue'] : [undefined, undefined])
  }
})

test('formati.md, 6: «Apertura» è la finestrella disegnata in SC-133', () => {
  const { at, says, week, can, skips } = opening.full
  assert.equal(sayCard(says, 'it'), 'Chiuso. Riapre lunedì alle 08:00.')
  assert.deepEqual(week.map((day) => day.map(({ from, to }) => `${clock(from)}-${clock(to)}`).join(' ') || 'chiuso'), [
    '08:00-20:00', '08:00-20:00', '08:00-13:00 15:00-20:00', '08:00-20:00', '08:00-20:00', '08:00-20:00', 'chiuso',
  ])
  assert.deepEqual(can, { open: null, close: { code: 'impossible' }, skip: null })
  assert.deepEqual(skips.map((one) => [hour(one.at), one.passed, one.crates, one.parcels, one.toBuild]), ['08:00', '07:30', '07:00', '05:00'].map((when) => [when, false, 2, 1, 1]))
  // è sabato sera, giorno 34, e il lunedì dopo è il 36
  assert.deepEqual([dayOf(at), ...skips.map((one) => dayOf(one.at)), ...skips.map(({ days }) => days)], [34, 36, 36, 36, 36, 2, 2, 2, 2])
  // al primo minuto di una partita sono le 07:00: si può saltare solo a ciò che deve ancora venire (PA-78)
  assert.deepEqual(opening.empty.skips.map((one) => [one.before, hour(one.at), one.passed]), [[0, '08:00', false], [30, '07:30', false], [60, '07:00', true], [180, '05:00', true]])
  assert.equal(sayCard(opening.empty.says, 'it'), 'Chiuso. La prima volta si apre a mano.')
  assert.equal(opening.empty.can.open?.code, 'open.nothing')
  assert.ok(opening.empty.week.every((day) => day.length === 1 && day[0].from === 8 * 60 && day[0].to === 20 * 60), 'PA-59')
})

test('formati.md, 6: il riepilogo è quello del salto di «Apertura»: ciò che doveva arrivare è arrivato', () => {
  const { at, from, to, goods, parcels, built, notices } = skipped.full, [toOpening] = opening.full.skips
  assert.deepEqual([from, to, at], [opening.full.at, toOpening.at, toOpening.at])
  for (const { product, units, crates } of goods) assert.equal(crates, Math.ceil(units / getProduct(product).crate))
  assert.deepEqual([sum(goods.map(({ crates }) => crates)), parcels.length], [toOpening.crates, toOpening.parcels])
  assert.ok(!notices.some(({ code }) => code === 'delivery.arrived'), 'conta solo l’ultima consegna: qui la merce arrivata è già in `goods` (SC-137)')
  // gli avvisi sono nati durante il salto, e i più recenti stanno in cima (SC-124)
  assert.ok(notices.every(({ since }, turn) => since > from && since <= to && (turn === 0 || since <= notices[turn - 1].since)))
  assert.deepEqual(notices.filter(({ code }) => code === 'day.closed').map(({ since, data }) => [since, data.day]), [[35 * DAY, 35], [34 * DAY, 34]])
  assert.deepEqual([built.length, skipped.empty.goods, skipped.empty.parcels, skipped.empty.built, skipped.empty.notices], [1, [], [], [], []])
})

test('formati.md, 6: in «Prezzi» c’è ogni prodotto in vendita, con il costo e il consigliato del catalogo', () => {
  for (const { items } of [prices.full, prices.empty]) {
    assert.deepEqual(items.map(({ product, group }) => [product, group]), PAGES.order.full.items.filter(({ group }) => group !== 'supplies').map(({ product, group }) => [product, group]))
    for (const { product, cost, advised } of items) assert.deepEqual([cost, advised], [getProduct(product).cost, getProduct(product).price])
  }
  assert.ok(prices.empty.items.every(({ price, advised }) => price === advised), 'SO-03')
  const changed = prices.full.items.filter(({ price, advised }) => price !== advised).map(({ product, price, cost }) => [product, euros(price), euros(margin(price, cost))])
  assert.deepEqual(changed, [['rice', '2,70 €', '0,70 €'], ['salt', '0,35 €', '−0,05 €'], ['fresh-milk', '1,80 €', '1,20 €']])
  // una bottiglia al prezzo consigliato lascia 1 € (SO-E2), e la scheda del latte dice gli stessi numeri
  const milk = prices.empty.items.find(({ product }) => product === 'fresh-milk')!
  assert.equal(margin(milk.price, milk.cost), 100)
  assert.deepEqual(PAGES.product.full.price, { cost: milk.cost, advised: milk.advised, price: milk.price })
})

test('formati.md, 6: il conto è quello del venerdì di cui parla l’avviso, e ogni casella torna con il catalogo e con il registro', () => {
  const amount = (row: string): number => account.full.rows.find((one) => one.row === row)!.amount
  const sold = [['fresh-milk', 26], ['rice', 12], ['butter', 4], ['yogurt', 8]] as const
  assert.equal(amount('income'), sum(sold.map(([product, units]) => units * getProduct(product).price)))
  // un collo di riso, uno di latte e uno di burro; il trasporto è 1,50 € più 0,50 € l'uno (ME-25)
  assert.equal(amount('goods'), -sum((['rice', 'fresh-milk', 'butter'] as const).map((product) => getProduct(product).crate * getProduct(product).cost)))
  assert.deepEqual([euros(amount('transport')), amount('building')], ['−3,00 €', 0])
  assert.equal(amount('total'), sum(ledger.full.rows.filter((row) => dayOf(row.at) === account.full.day).map((row) => row.amount)))
  const notice = PAGES.notices.full.notices.find(({ code }) => code === 'day.closed')!
  assert.deepEqual([notice.data, notice.goTo.page], [{ day: account.full.day, money: amount('total') }, { page: 'account', of: account.full.day }])
  for (const { rows, day, today, previous, next, at, causes, closing, without } of [account.full, account.empty]) {
    assert.deepEqual(rows.map(({ row }) => row), ['income', 'goods', 'building', 'transport', 'total'], 'l’ordine di SO-34')
    assert.equal(rows.at(-1)!.amount, sum(rows.slice(0, -1).map((row) => row.amount)))
    assert.deepEqual([today, previous, next], [day === dayOf(at), day === 1 ? null : day - 1, day === dayOf(at) ? null : day + 1])
    assert.equal(without, sum(causes.map(({ customers }) => customers)) + closing)
    assert.ok(causes.every(({ customers }, turn) => customers > 0 && (turn === 0 || customers <= causes[turn - 1].customers)))
    // ognuno cercava almeno quello (CL-55), e la fotografia è di quel giorno (CL-99)
    for (const one of causes) {
      const { customers, lost, moment } = one, product = one.cause === 'missing' ? one.product : one.moment!.product
      // di chi ha trovato un prezzo troppo alto si sa che cosa cercava solo l'ultimo (CL-98)
      assert.ok(lost! >= (one.cause === 'missing' ? customers : 1) * getProduct(product).price && dayOf(moment!.at) === day, product)
    }
  }
})

test('formati.md, 6: nel registro il saldo torna riga per riga, fino a quello della barra', () => {
  const { at, rows, days } = ledger.full
  assert.equal(rows[0].after, PAGES.bar.full.balance)
  for (const [turn, { after, amount }] of rows.entries()) if (turn > 0) assert.equal(rows[turn - 1].after - rows[turn - 1].amount, after, `riga ${turn}: ${amount}`)
  assert.ok(rows.every((row, turn) => row.at <= at && (turn === 0 || row.at <= rows[turn - 1].at)))
  // oggi e i sette giorni prima riga per riga, tutti gli altri con i totali (SO-29)
  assert.deepEqual([...new Set(rows.map((row) => dayOf(row.at)))], [34, 33, 32, 31, 30, 29, 28, 27])
  assert.deepEqual(days.map(({ day }) => day), Array.from({ length: 26 }, (_, turn) => 26 - turn))
  // il giorno del conto: gli stessi scontrini, lo stesso incasso
  const sales = rows.filter((row) => dayOf(row.at) === account.full.day && row.kind === 'sale')
  assert.deepEqual([sales.length, sum(sales.map(({ amount }) => amount))], [account.full.receipts, account.full.rows[0].amount])
  // i colli di oggi sono i quattordici dell'avviso, arrivati due ore dopo
  const order = rows.find(({ kind }) => kind === 'goods')!, milk = getProduct('fresh-milk')
  assert.equal(order.amount, -(14 * milk.crate * milk.cost + 150 + 14 * 50))
  assert.equal(order.at + 2 * HOUR, PAGES.notices.full.notices.find(({ code }) => code === 'delivery.arrived')!.since)
  assert.deepEqual(rows.filter(({ thing }) => thing !== null).map(({ kind, thing, amount }) => [kind, amount, getFurniture(thing!).price]), [['furniture', -35_000, 35_000], ['resale', 4_500, 15_000]])
  assert.deepEqual([ledger.empty.rows, ledger.empty.days, ledger.empty.choices], [[], [], []])
})

test('formati.md, 6: il livello è quello della barra, e ciò che manca sono 275 scontrini, come in SV-E1', () => {
  for (const [page, bar] of [[level.full, PAGES.bar.full], [level.empty, PAGES.bar.empty]] as const) {
    assert.deepEqual([page.level, page.xp, page.xpNeeded, page.points], [bar.level, bar.xp, bar.xpNeeded, bar.points])
    assert.equal(page.missing, page.xpNeeded! - page.xp)
    assert.deepEqual(page.sources, [{ from: 'receipt', xp: 2 }, { from: 'firstPurchase', xp: 3 }])
  }
  assert.equal(level.full.missing! / level.full.sources[0].xp, 275)
})

test('formati.md, 3: senza buste si dice perché non si apre, e come si fa', () => {
  const say = (then: 'coming' | 'restock' | 'aboard' | 'order') => [sayReason({ code: 'open.noBags', then }, 'it'), sayReason({ code: 'open.noBags', then }, 'en')]
  assert.deepEqual(say('restock'), ['Per aprire servono le buste di carta: sono nel retro, rifornisci la cassa.', 'To open, you need paper bags: they’re in the back room, restock the checkout.'])
  assert.deepEqual(say('order'), ['Per aprire servono le buste di carta: ordinane un collo.', 'To open, you need paper bags: order a crate.'])
  assert.equal(sayReason({ code: 'open.noBags', then: 'arrives', at: 10 * HOUR + 40 * MINUTE }, 'it'), 'Per aprire servono le buste di carta: arrivano alle 10:40.')
})
