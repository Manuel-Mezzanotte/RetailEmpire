// Chi viene nel negozio finto: gruppi, cestini, carrelli, liste (docs/TECNICA.md, 11). I nomi delle prove non hanno codici di regole: quelle vere sono di altri.
import assert from 'node:assert/strict'
import test from 'node:test'
import { CARRIES } from '@/catalog'
import type { Slot } from '@/shared/basics'
import { readSegments, type PersonLook } from '@/shared/frame'
import { whoIs } from '@/shared/names'
import type { BarPage } from '@/shared/pages/bar'
import type { CustomerPage, Visit } from '@/shared/pages/customer'
import type { StockroomPage } from '@/shared/pages/stockroom'
import { MOMENTS, type FakeShop } from '@/stand-in/rules'
import { MINUTE, ask, does, newShop, run, runUntil } from './fake-shop'

const customers = (shop: FakeShop) => [...shop.people.values()].filter(({ look }) => look.kind === 'customer')
const pageOf = (shop: FakeShop, { id }: PersonLook): CustomerPage => ask<CustomerPage>(shop, 'customer', { of: id })

test('TECNICA 11: vengono una famiglia di tre con il carrello, uno studente con il cestino e un anziano a mano; chi sono lo dice il loro numero', () => {
  const shop = newShop(), carried = new Map<string, Set<string>>(), names = new Set<string>()
  run(shop, 60, () => {
    for (const { look, holds, visit } of customers(shop)) {
      const { profile, companions, carrier } = visit!, key = `${profile} +${companions} ${carrier}`
      carried.set(key, (carried.get(key) ?? new Set()).add(holds?.what ?? 'niente'))
      names.add(visit!.name)
      assert.deepEqual([look.profile, look.companions, look.woman], [profile, companions, visit!.woman])
    }
    return false
  })
  // il carrello ce l'ha da quando arriva, il cestino da quando è dentro; chi compra a mano ha le mani vuote finché non prende
  assert.deepEqual([...carried.get('family +2 cart')!], ['cart'])
  assert.deepEqual([...carried.get('student +0 basket')!].slice(0, 2), ['niente', 'basket'])
  assert.deepEqual([...carried.get('senior +0 hand')!].slice(0, 2), ['niente', 'units'])
  const shopAgain = newShop()
  run(shopAgain, 60)
  assert.deepEqual(customers(shopAgain).map(({ look, visit }) => [look, visit]), customers(shop).map(({ look, visit }) => [look, visit]), 'la stessa partita fa venire sempre le stesse persone')
  assert.deepEqual([...names].slice(0, 3), [0, 1, 2].map((group) => whoIs(shop.game.seed, group).name))
})

test('TECNICA 11: cestino e carrello si riempiono in tre altezze; pagato, il carrello resta con le buste dentro e il cestino diventa una busta', () => {
  const shop = newShop(), heights = new Map<Slot, number>(), after = new Set<string>()
  run(shop, 120, () => {
    for (const { who, holds, visit, goods } of customers(shop)) {
      if (!holds) continue
      const { carrier, taken, doing } = visit!, hasPaid = doing.is === 'leaving' && doing.why === null && taken.length > 0
      assert.deepEqual(holds.products, taken.slice(0, 12))
      if (hasPaid) {
        assert.deepEqual([holds.what, holds.paid, goods], [carrier === 'cart' ? 'cart' : 'bag', carrier === 'cart' ? true : undefined, []])
        after.add(holds.what)
        continue
      }
      assert.equal(holds.what, carrier === 'hand' ? 'units' : carrier)
      assert.ok(carrier !== 'hand' || (taken.length <= CARRIES.hand && holds.fill === 0))
      if (carrier !== 'hand') { assert.equal(holds.fill > 0, taken.length > 0); heights.set(who, Math.max(heights.get(who) ?? 0, holds.fill)) }
    }
    return false
  })
  assert.deepEqual([...after].sort(), ['bag', 'cart'])
  assert.ok([...heights.values()].some((fill) => fill >= 2))
})

test('formati.md, 4: nei tratti di chi ha un carrello il carrello sta davanti, e in quelli degli altri non c’è', () => {
  const shop = newShop(), seen = new Set<string>()
  for (const end = shop.now + 30 * MINUTE; shop.now < end;) {
    shop.advance(shop.now + 100)
    const carts = new Set(customers(shop).filter(({ holds }) => holds?.what === 'cart').map(({ who }) => who))
    for (const { who, cart } of readSegments(shop.takeFrame())) if (shop.people.has(who)) { assert.equal(cart, carts.has(who) ? 'ahead' : null); seen.add(String(cart)) }
  }
  assert.deepEqual([...seen].sort(), ['ahead', 'null'])
})

test('TECNICA 11: chi non trova un prodotto lo pensa, e se non prende niente esce dicendo perché', () => {
  const shop = newShop(), visitOf = (who: Slot): Visit => pageOf(shop, shop.person(who).look).visit!
  // il terzo che entra cerca il burro, che è finito
  const butter = (): Visit | undefined => customers(shop).map(({ who }) => visitOf(who)).find(({ list }) => list.some(({ product, went }) => product === 'butter' && went === 'missing'))
  runUntil(shop, 'qualcuno non trova il burro', () => butter() !== undefined)
  const [{ thought, goTo }] = butter()!.thoughts
  assert.deepEqual([thought, goTo], [{ is: 'notFound', product: 'butter' }, { furniture: shop.piece(8).look.id }])
  // tutto venduto: chi entra dopo non trova niente
  for (const { slot, look } of shop.pieces.values()) if (slot > 1 && slot < 21) look.shelves.forEach((_, i) => shop.setShelf({ slot, shelf: i + 1 }, { ...look.shelves[i], units: 0 }))
  shop.byHand = true
  const gone = (): Visit | undefined => customers(shop).map(({ who }) => visitOf(who)).find(({ doing }) => doing.is === 'leaving' && doing.why !== null)
  runUntil(shop, 'qualcuno esce senza niente', () => gone() !== undefined)
  const { doing, list } = gone()!
  assert.ok(doing.is === 'leaving' && doing.why?.cause === 'missing' && doing.why.goTo.furniture)
  assert.equal(doing.why.product, list[0].product)
})

test('TECNICA 11: chi aspetta alla cassa sa da quanti minuti; dopo un quarto d’ora la fila gli pesa, e se mancano le buste se ne accorge', () => {
  const shop = newShop({ bags: 0 }), first = () => shop.person(shop.line[0]), visit = (): Visit => pageOf(shop, first().look).visit!
  runUntil(shop, 'qualcuno è in fila', () => shop.line.length > 0 && visit().doing.is === 'inLine')
  const since = shop.joined.get(shop.line[0])!
  run(shop, 1)
  assert.deepEqual(visit().thoughts[0].thought, { is: 'noBags' })
  run(shop, 15)
  assert.deepEqual(visit().doing, { is: 'inLine', minutes: Math.floor((shop.now - since) / MINUTE) })
  assert.deepEqual([visit().thoughts[0].thought, visit().thoughts[0].goTo], [{ is: 'longQueue' }, { furniture: shop.piece(0).look.id }])
  assert.equal(new Set(visit().thoughts.map(({ thought }) => thought.is)).size, visit().thoughts.length, 'ognuno una volta sola')
})

test('TECNICA 11: in «Magazzino» ciò che è da riordinare sta in cima, anche se nel retro non ce n’è; la barra dice quanti sono, e i moduli liberi si contano', () => {
  const shop = newShop(), page = (): StockroomPage => ask<StockroomPage>(shop, 'stockroom'), count = () => ask<BarPage>(shop, 'bar').toReorder
  const short = () => page().goods.filter(({ stock }) => stock && stock.crates > 0).map(({ product, stockroom, stock }) => [product, stockroom, stock!.min, stock!.crates * 12])
  // lo zucchero della tavola f2-prodotto: 18 pezzi, minimo 20, «Ordina 60»
  assert.deepEqual(short()[0], ['sugar', 18, 20, 60])
  assert.deepEqual(page().goods.slice(0, 4).map(({ product }) => product), ['sugar', 'butter', 'mozzarella', 'spaghetti'])
  assert.deepEqual([count(), page().freeModules], [3, 3])
  // ordinando si toglie dall'elenco: la merce in viaggio conta già
  does(shop, { do: 'goods.order', lines: [{ product: 'sugar', crates: 1 }], cost: 12 * 70 + 200 })
  assert.equal(count(), 2)
  does(shop, { do: 'shelf.assign', furniture: shop.piece(25).look.id, shelves: [1], product: 'couscous' })
  assert.equal(page().freeModules, 2, 'anche vuoto, adesso aspetta il suo prodotto')
})

test('formati.md, 6: «Trovati» conta anche il prodotto simile, come Anna nella tavola, 4 su 6', () => {
  const { found, wanted, list } = MOMENTS.inLine.visit!
  assert.deepEqual([found, wanted, list.filter(({ went }) => went === 'similar').length], [4, 6, 1])
  const shop = newShop(), seeking = () => customers(shop).find(({ visit }) => visit!.doing.is === 'seeking')
  runUntil(shop, 'un cliente cerca qualcosa', () => seeking() !== undefined)
  const { look, visit } = seeking()!, before = pageOf(shop, look).visit!, first = before.list.findIndex(({ went }) => went === 'toTake')
  visit!.list = before.list.map((item, index) => (index === first ? { ...item, went: 'similar' } : item))
  assert.equal(pageOf(shop, look).visit!.found, before.found + 1)
})
