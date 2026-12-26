// Gli avvisi del negozio finto (docs/tecnica/formati.md, 7): quando nascono, cambiano, si chiudono e si riaprono. I nomi delle prove non
// hanno codici di regole: quelle vere sono di altri.
import assert from 'node:assert/strict'
import test from 'node:test'
import { getFurniture } from '@/catalog'
import { lot, type Slot } from '@/shared/basics'
import type { BarPage } from '@/shared/pages/bar'
import type { NoticesPage } from '@/shared/pages/notices'
import type { FakeShop } from '@/stand-in/rules'
import { sayNotice } from '@/text'
import { DAY, HOUR, MINUTE, allNotices, ask, does, idAt, newShop, noticeOf, parcelAt, run, runUntil, untilIdle, works } from './fake-shop'

const FRIDGE: Slot = 8
const open = (shop: FakeShop) => ask<NoticesPage>(shop, 'notices').notices
const bell = (shop: FakeShop) => ask<BarPage>(shop, 'bar').bell
const butter = (shop: FakeShop) => noticeOf(shop, 'product.missing')!
const second = (shop: FakeShop, code: Parameters<typeof noticeOf>[1]) => sayNotice(noticeOf(shop, code)!, 'it').second.replaceAll('\u00a0', ' ')

test('formati.md, 7: un prodotto finito è un avviso solo, e dice sempre il rimedio di adesso', () => {
  const shop = newShop(), { id, since } = butter(shop)
  assert.deepEqual(open(shop).map(({ code, level, about, data, goTo, read, until }) => ({ code, level, about, data, goTo, read, until })), [
    { code: 'product.missing', level: 'warning', about: 'butter', data: { then: 'order' }, goTo: { page: { page: 'product', of: 'butter' } }, read: false, until: null },
  ])
  // manca già da un po': il negozio finto comincia alle 10:00
  assert.equal(since, 2 * DAY + 9 * HOUR + 40 * MINUTE)
  does(shop, { do: 'goods.order', lines: [{ product: 'butter', crates: 1 }], cost: 3_300 + 200 })
  const arrives = shop.now + 30 * MINUTE
  assert.deepEqual([butter(shop).data, butter(shop).goTo], [{ then: 'arrives', at: arrives }, { furniture: idAt(shop, FRIDGE) }])
  run(shop, 30)
  assert.deepEqual([butter(shop).data, butter(shop).goTo, second(shop, 'product.missing')], [{ then: 'restock' }, { furniture: idAt(shop, FRIDGE) }, 'Nel retro ce n’è: rifornisci.'])
  works(shop, { kind: 'restock', furniture: idAt(shop, FRIDGE), shelves: [8] })
  assert.deepEqual(butter(shop).data, { then: 'coming' })
  untilIdle(shop)
  // risolto: sparisce da quelli da sistemare, e resta fra quelli della settimana
  run(shop, 1)
  assert.ok(!open(shop).some(({ code }) => code === 'product.missing'))
  assert.equal(butter(shop).id, id)
  assert.ok((butter(shop).until ?? 0) > arrives)
  // finisce di nuovo entro un'ora: è lo stesso avviso
  works(shop, { kind: 'takeBack', furniture: idAt(shop, FRIDGE), shelves: [8] })
  runUntil(shop, 'il burro torna a mancare', () => butter(shop).until === null)
  assert.deepEqual([butter(shop).id, butter(shop).since], [id, since])
  assert.equal(allNotices(shop).filter(({ code }) => code === 'product.missing').length, 1)
})

test('formati.md, 7: un avviso risolto da più di un’ora non si riapre: ne nasce un altro', () => {
  const shop = newShop(), { id } = butter(shop)
  shop.setShelf({ slot: FRIDGE, shelf: 8 }, { product: 'butter', units: 25 })
  run(shop, 1.1)
  const { until } = butter(shop)
  assert.ok(until !== null)
  shop.now += HOUR
  shop.setShelf({ slot: FRIDGE, shelf: 8 }, { product: 'butter', units: 0 })
  shop.bell.check(shop)
  assert.deepEqual(allNotices(shop).filter(({ about }) => about === 'butter').map((one) => [one.id === id, one.until]), [[false, null], [true, until]])
  // dopo sette giorni quello finito si dimentica; uno che c'è ancora no
  shop.now += 7 * DAY
  shop.bell.check(shop)
  assert.deepEqual(allNotices(shop).filter(({ about }) => about === 'butter').map((one) => one.id === id), [false])
})

test('formati.md, 7: il pacco arrivato si chiude quando lo si monta; l’arredo pronto, quando ha un prodotto', () => {
  const shop = newShop(), id = parcelAt(shop, 'wall-shelf-small'), furniture = { id, model: 'wall-shelf-small', number: 14 }
  const parcel = noticeOf(shop, 'parcel.arrived')
  assert.deepEqual([parcel?.level, parcel?.about, parcel?.data, parcel?.goTo, parcel?.until], ['info', id, { furniture }, { furniture: id }, null])
  works(shop, { kind: 'build', furniture: id })
  untilIdle(shop)
  run(shop, 1)
  assert.ok(noticeOf(shop, 'parcel.arrived')?.until !== null)
  const ready = noticeOf(shop, 'furniture.ready')
  assert.deepEqual([ready?.data, ready?.goTo, ready?.until], [{ furniture, then: 'product' }, { furniture: id }, null])
  // letto non vuol dire fatto: c'è ancora un prodotto da scegliere
  does(shop, { do: 'notice.read', notices: [ready!.id] })
  assert.deepEqual([noticeOf(shop, 'furniture.ready')?.read, noticeOf(shop, 'furniture.ready')?.until], [true, null])
  does(shop, { do: 'shelf.assign', furniture: id, shelves: [1], product: 'salt' })
  assert.ok(noticeOf(shop, 'furniture.ready')?.until !== null)
})

test('formati.md, 7: una cassa pronta serve, uno scaffale del retro riceve: letto, il loro avviso è finito', () => {
  const shop = newShop()
  for (const [model, then] of [['checkout-compact', 'serve'], ['storage-rack-small', 'store']] as const) {
    const id = does(shop, { do: 'furniture.buy', model, place: { ...lot(12, 5), facing: 2 }, cost: getFurniture(model).price }), about = () => allNotices(shop).filter((one) => one.about === id)
    run(shop, 29)
    assert.deepEqual(about(), [], 'una sagoma non è ancora arrivata')
    run(shop, 1)
    assert.deepEqual(about().map(({ code }) => code), ['parcel.arrived'])
    works(shop, { kind: 'build', furniture: id })
    untilIdle(shop)
    const ready = about().find(({ code }) => code === 'furniture.ready')
    assert.deepEqual([ready?.data.then, ready?.until], [then, null])
    does(shop, { do: 'notice.read', notices: [ready!.id] })
    assert.ok(!open(shop).some((one) => one.about === id && one.code === 'furniture.ready'))
  }
})

test('formati.md, 7: le consegne di un giorno stanno in un avviso solo, che torna da leggere; letto, è finito', () => {
  const shop = newShop(), order = (product: string, cost: number): void => { does(shop, { do: 'goods.order', lines: [{ product, crates: 1 }], cost: cost + 200 }); run(shop, 31) }
  order('spaghetti', 2_000)
  const first = noticeOf(shop, 'delivery.arrived')!
  assert.deepEqual([first.level, first.data, first.goTo], ['info', { crates: 1, stockroom: 1, dock: 0 }, { page: { page: 'stockroom' } }])
  does(shop, { do: 'notice.read', notices: [first.id] })
  assert.ok(!open(shop).some(({ code }) => code === 'delivery.arrived'))
  order('fresh-milk', 1_440)
  const again = noticeOf(shop, 'delivery.arrived')!
  assert.deepEqual([again.id, again.data, again.read, again.until], [first.id, { crates: 2, stockroom: 1, dock: 1 }, false, null])
  assert.equal(second(shop, 'delivery.arrived'), '1 è in magazzino, 1 allo scarico.')
  shop.now += DAY
  order('spaghetti', 2_000)
  assert.equal(allNotices(shop).filter(({ code }) => code === 'delivery.arrived').length, 2)
})

test('formati.md, 7: allo scarico restano dei colli, il camion ne ha ancora, in sala non c’è più niente', () => {
  const shop = newShop(), dock = { cell: lot(18, 9), page: { page: 'dock' } }
  // il budino è freddo, e nel retro di freddo non c'è niente: non è che manchi il posto, manca lo scaffale
  shop.dock[0] = { product: 'pudding', units: 20 }
  run(shop, 1)
  assert.equal(noticeOf(shop, 'stockroom.full'), undefined)
  for (const [slot, shelf] of [[24, 2], [25, 1], [25, 2]] as const) shop.setShelf({ slot, shelf }, { product: 'couscous', units: 1 })
  shop.dock[1] = { product: 'vinegar', units: 12 }
  run(shop, 1)
  const full = noticeOf(shop, 'stockroom.full')
  assert.deepEqual([full?.level, full?.about, full?.data, full?.goTo], ['warning', null, { crates: 1 }, dock])
  does(shop, { do: 'goods.order', lines: [{ product: 'butter', crates: 3 }], cost: 9_900 + 300 })
  for (const place of [2, 3, 4]) shop.dock[place] = { product: 'pudding', units: 20 }
  run(shop, 31)
  assert.deepEqual([noticeOf(shop, 'truck.holding')?.data, noticeOf(shop, 'truck.holding')?.goTo], [{ crates: 2 }, dock])
  for (const { slot, look } of [...shop.pieces.values()]) if (slot >= 2 && slot < 21) shop.piece(slot).look = { ...look, shelves: look.shelves.map(({ product }) => ({ product, units: 0 })) }
  run(shop, 1)
  assert.equal(noticeOf(shop, 'shop.nothingToSell')?.goTo.furniture, idAt(shop, 2))
})

test('formati.md, 7: se alla cassa c’è chi aspetta e il proprietario è altrove, l’avviso e l’icona lo dicono finché non torna', () => {
  const shop = newShop(), about = idAt(shop, 0), icon = () => shop.snapshot().furniture[0].icon
  does(shop, { do: 'owner.stop' })
  runUntil(shop, 'c’è una fila', () => shop.line.length > 0)
  assert.deepEqual([icon(), noticeOf(shop, 'checkout.unserved')], [null, undefined])
  does(shop, { do: 'owner.go', to: lot(18, 7) })
  run(shop, 1)
  const notice = noticeOf(shop, 'checkout.unserved')
  assert.equal(icon(), 'unserved')
  assert.deepEqual([notice?.level, notice?.about, notice?.data, notice?.goTo], [
    'warning', about, { furniture: { id: about, model: 'checkout-compact', number: 1 }, waiting: shop.line.length }, { furniture: about },
  ])
  runUntil(shop, 'torna a servire', () => icon() === null)
  run(shop, 1)
  assert.ok(noticeOf(shop, 'checkout.unserved')?.until !== null)
})

test('formati.md, 7: una cassa avverte da cinquanta buste in giù, ognuna per sé', () => {
  const shop = newShop(), fill = (slot: Slot, units: number): void => { shop.setShelf({ slot, shelf: 1 }, { product: 'paper-bags', units }); shop.bell.check(shop) }
  const bags = () => open(shop).filter(({ code }) => code === 'checkout.bags').map(({ about, data, level }) => ({ about, units: data.units, then: data.then, level }))
  fill(1, 51)
  assert.deepEqual(bags(), [])
  fill(1, 50)
  assert.deepEqual(bags(), [{ about: idAt(shop, 1), units: 50, then: 'order', level: 'warning' }])
  fill(0, 0)
  shop.dock[0] = { product: 'paper-bags', units: 100 }
  works(shop, { kind: 'restock', furniture: idAt(shop, 0), shelves: [1] })
  // solo a quella a cui le sta portando
  assert.deepEqual(new Map(bags().map(({ about, then }) => [about, then])), new Map([[idAt(shop, 0), 'coming'], [idAt(shop, 1), 'restock']]))
  // finché da qualche parte ce n'è si va alla cassa; se non ce n'è più nemmeno una si va a ordinarle
  const goTo = () => open(shop).filter(({ code }) => code === 'checkout.bags').map((one) => one.goTo)
  assert.ok(goTo().every(({ furniture }) => furniture !== undefined))
  shop.dock[0] = null
  fill(1, 0)
  assert.deepEqual(goTo(), [0, 1].map(() => ({ page: { page: 'product', of: 'paper-bags' } })))
})

test('formati.md, 6: la campana conta quelli da leggere, ha il colore del più grave, e per cinque minuti dice i nuovi', () => {
  const shop = newShop(), { id } = butter(shop)
  // il burro manca da prima che il negozio finto cominci: non è successo adesso
  assert.deepEqual([bell(shop).unread, bell(shop).worst, bell(shop).fresh], [1, 'warning', []])
  does(shop, { do: 'notice.read', notices: [id] })
  assert.deepEqual([bell(shop).unread, bell(shop).worst], [0, 'warning'])
  // un avviso che si limita a dire non passa sotto la campana. Il proprietario intanto resta alla cassa
  does(shop, { do: 'owner.stop' })
  const parcel = parcelAt(shop, 'wall-shelf-small')
  assert.deepEqual([bell(shop).unread, bell(shop).worst, bell(shop).fresh], [1, 'warning', []])
  // dal più grave, poi dal più recente
  assert.deepEqual(open(shop).map(({ level, about }) => [level, about]), [['warning', 'butter'], ['info', parcel]])
  shop.setShelf({ slot: FRIDGE, shelf: 8 }, { product: 'butter', units: 25 })
  shop.bell.check(shop)
  assert.equal(bell(shop).worst, 'info')
  // nato a metà di un minuto, esce dalla barra quando cambia il minuto che si legge
  const at = shop.now - (shop.now % MINUTE) + MINUTE
  shop.advance(at + 500)
  shop.setShelf({ slot: 1, shelf: 1 }, { product: 'paper-bags', units: 40 })
  shop.bell.check(shop)
  shop.advance(at + 5 * MINUTE + 900)
  assert.deepEqual(bell(shop).fresh.map(({ code }) => code), ['checkout.bags'])
  shop.advance(at + 6 * MINUTE)
  assert.deepEqual(bell(shop).fresh, [])
  // uno appena nato che si è già letto non è più nuovo
  shop.setShelf({ slot: 1, shelf: 1 }, { product: 'paper-bags', units: 500 })
  shop.setShelf({ slot: 0, shelf: 1 }, { product: 'paper-bags', units: 40 })
  shop.bell.check(shop)
  const [fresh] = bell(shop).fresh
  assert.equal(fresh?.about, idAt(shop, 0))
  does(shop, { do: 'notice.read', notices: [fresh?.id ?? 0] })
  assert.deepEqual(bell(shop).fresh, [])
})
