// Le regole finte (docs/TECNICA.md, 11). I nomi delle prove non hanno codici di regole: quelle vere sono ancora da costruire.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FURNITURE, TRUCK_STAY, TRUCK_WAY, getFurniture, getGoods } from '@/catalog'
import { createClient } from '@/runtime/client'
import { cellNumber, lot } from '@/shared/basics'
import type { Cell, Slot } from '@/shared/basics'
import type { PageState } from '@/shared/envelopes'
import { ACTION, SEGMENT_BYTES, TRUCK, readSegments, type Change, type Frame, type Segment } from '@/shared/frame'
import type { BarPage } from '@/shared/pages/bar'
import type { BuildPage } from '@/shared/pages/build'
import type { FurniturePage } from '@/shared/pages/furniture'
import { FakeShop, PAGES, createFakeRules, readPage } from '@/stand-in/rules'
import { Playback } from '../../src/world/playback'
import { ShopCopy } from '../../src/world/shop-copy'
import { startStructure } from '../world/shop'
import { GAME, connect } from './fake-wire'

const FRIDGE: Slot = 8
const MINUTE = 1000
/** Quanti minuti ci mette il camion a entrare e a uscire, e quanto resta fermo. */
const [COMES, GOES] = [TRUCK_WAY.comes, TRUCK_WAY.goes].map((way) => way.reduce((sum, { lasts }) => sum + lasts / MINUTE, 0)), STAY = TRUCK_STAY / MINUTE
const PAGE: PageState = { camera: { x: 60, z: 77, floor: 0, distance: 20, turn: 0 } }

/** Porta avanti il negozio un passo alla volta, come fa il filo, e dà ogni messaggio con i suoi tratti già letti. */
function run(shop: FakeShop, minutes: number, each: (news: Omit<Frame, 'step' | 'pace'>, segments: readonly Segment[]) => void = () => {}): void {
  for (const until = shop.now + minutes * MINUTE; shop.now < until;) {
    shop.advance(shop.now + 100)
    const news = shop.takeFrame()
    each(news, readSegments(news))
  }
}
const unitsIn = (shop: FakeShop, slot: Slot): number => shop.piece(slot).look.shelves.reduce((sum, { units }) => sum + units, 0)

test('TECNICA 11: è la pianta di full-plan, con i muri, il marciapiede e i posti auto di partenza', () => {
  const { structure, furniture, dock } = new FakeShop(GAME).snapshot()
  // gli stessi muri, scritti a mano da un altro per provare la vista: qui conta solo che ci siano tutti, non in che ordine
  const sorted = (from: typeof structure) => ({ ...from, edges: [...from.edges].sort((a, b) => a.edge.row - b.edge.row || a.edge.col - b.edge.col || (a.edge.side < b.edge.side ? -1 : 1)) })
  assert.deepEqual(sorted(structure), sorted(startStructure()))
  assert.deepEqual(dock, [null, null, null, null, null, null])
  const count = new Map<string, number>()
  for (const { now } of furniture) count.set(now.model, (count.get(now.model) ?? 0) + 1)
  // CO-E7: 26 arredi, con lo scaffale 002 al posto dell'ortofrutta 037, che è della fase 2
  assert.deepEqual(Object.fromEntries(count), {
    'checkout-compact': 2, 'wall-shelf-small': 13, 'fridge-double-door': 2, 'gondola-small': 2, 'wall-shelf-large': 2, 'storage-rack-small': 5,
    sidewalk: 38 + 10, 'parking-space': 4, // il marciapiede davanti all'edificio, e il vialetto
  })
  const at = (model: string, number: number) => furniture.find(({ now }) => now.model === model && now.number === number)?.now.place
  assert.deepEqual(at('fridge-double-door', 1), { ...lot(8, 2), facing: 2 })
  assert.deepEqual(at('gondola-small', 2), { ...lot(6, 5), facing: 0 })
  assert.deepEqual([1, 2, 3, 4].map((number) => at('parking-space', number)?.col), [2, 5, 8, 11].map((col) => lot(col, 14).col))
})

test('TECNICA 11: ogni ripiano tiene ciò che ci sta, e ogni prodotto può starci', () => {
  for (const { look } of new FakeShop(GAME).pieces.values()) {
    const { space, shelves } = getFurniture(look.model)
    assert.equal(look.shelves.length, shelves)
    for (const { product, units } of look.shelves) if (product) assert.ok(units * getGoods(product).size <= space, `${look.model} ${look.number}: ${units} ${product}`)
  }
})

test('TECNICA 11: cinque clienti girano per il negozio, uno dopo l’altro, senza fermarsi mai', () => {
  const shop = new FakeShop(GAME), visits = new Map<Slot, number>(), cells = new Map<Slot, Set<number>>()
  let paid = 0
  run(shop, 600, ({ changes }, segments) => {
    for (const change of changes) {
      if (change.is === 'enter') visits.set(change.who, (visits.get(change.who) ?? 0) + 1)
      if (change.is === 'receipt') { paid++; assert.ok(change.total > 0) }
    }
    for (const { who, action, toX, toZ } of segments) if (action === ACTION.walk) cells.set(who, (cells.get(who) ?? new Set()).add(Math.floor(toZ) * 120 + Math.floor(toX)))
  })
  assert.deepEqual([...visits.keys()].sort(), [1, 2, 3, 4, 5])
  for (const who of visits.keys()) {
    assert.ok((visits.get(who) ?? 0) >= 10, `il cliente ${who} è entrato ${visits.get(who)} volte in dieci minuti veri`)
    assert.ok((cells.get(who)?.size ?? 0) >= 40, `il cliente ${who} ha visto solo ${cells.get(who)?.size} caselle`)
  }
  assert.ok(paid >= 60, `solo ${paid} scontrini in dieci minuti veri`)
})

test('TECNICA 11: ogni cassa ha le sue buste, e una comprata adesso il loro cartellino; i clienti non le mettono nella spesa e il camion non le porta', () => {
  const shop = new FakeShop(GAME), tills = (from: FakeShop) => from.snapshot().furniture.filter(({ now }) => now.model === 'checkout-compact').map(({ now }) => now.shelves)
  assert.deepEqual(tills(shop), [[{ product: 'paper-bags', units: 340 }], [{ product: 'paper-bags', units: 500 }]])
  // anche se in nessuna cassa ce n'è più una: non sono un prodotto finito
  for (const slot of [0, 1]) shop.piece(slot).look = { ...shop.piece(slot).look, shelves: [{ product: 'paper-bags', units: 0 }] }
  run(shop, 400, ({ changes }) => {
    for (const change of changes) {
      if (change.is === 'hands') assert.ok(!change.holds?.products?.includes('paper-bags'), 'qualcuno ha in mano delle buste')
      if (change.is === 'dock') assert.ok(change.crates.every((crate) => crate?.product !== 'paper-bags'), 'il camion ha portato delle buste')
    }
  })
  shop.apply({ do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(12, 5), facing: 1 }, cost: 60_000 })
  assert.deepEqual(tills(shop).at(-1), [{ product: 'paper-bags', units: 0 }])
})

test('TECNICA 11: chi apre il negozio può dire quante buste restano nella prima cassa: una a scontrino, e finite quelle la fila aspetta', () => {
  const shop = new FakeShop({ ...GAME, bags: 3 }), checkout = shop.piece(0), left = () => checkout.look.shelves[0].units
  /** Le buste rimaste dopo ogni scontrino, e l'ultima icona della cassa. */
  const watch = (minutes: number) => {
    const receipts: number[] = [], icons: (string | null)[] = []
    run(shop, minutes, ({ changes }) => {
      for (const change of changes) {
        if (change.is === 'receipt') receipts.push(left())
        if (change.is === 'icon' && change.furniture === 0) icons.push(change.icon)
      }
    })
    return { receipts, icon: icons.at(-1) }
  }
  assert.deepEqual([watch(200), left(), shop.line.length > 0], [{ receipts: [2, 1, 0], icon: 'empty' }, 0, true])
  const card = readPage(shop, { page: 'furniture', of: checkout.look.id }) as FurniturePage
  assert.deepEqual([card.says, card.shelves[0].missing], [{ code: 'bags.missing' }, true])
  // portate le buste, si ricomincia a servire
  shop.dock[0] = { product: 'paper-bags', units: 100 }
  shop.apply({ do: 'owner.work', work: { kind: 'restock', furniture: checkout.look.id, shelves: [1] } })
  const { receipts, icon } = watch(60)
  assert.deepEqual([receipts.slice(0, 2), icon], [[99, 98], null])
})

test('TECNICA 11: il frigo si svuota del tutto, lo dice con l’icona, e poi si riempie di nuovo', () => {
  const shop = new FakeShop(GAME), icons: string[] = []
  let least = unitsIn(shop, FRIDGE), refilled = 0
  assert.equal(least, 87)
  run(shop, 480, ({ changes }) => {
    const units = unitsIn(shop, FRIDGE)
    if (units > least) refilled = Math.max(refilled, units)
    else least = units
    for (const change of changes) if (change.is === 'icon' && change.furniture === FRIDGE) icons.push(`${change.icon} ${change.shelf}`)
  })
  assert.ok(least <= 8, `nel frigo restano sempre almeno ${least} pezzi`)
  assert.ok(refilled >= 40, `dopo si arriva al massimo a ${refilled} pezzi`)
  // all'inizio manca il burro, che ha l'ottavo ripiano; poi il latte, che ha i primi cinque
  assert.equal(new FakeShop(GAME).snapshot().furniture.find(({ slot }) => slot === FRIDGE)?.shelf, 8)
  assert.ok(icons.includes('empty 1') && icons.includes('null undefined'), icons.join(', '))
})

test('TECNICA 11: un camion ogni due minuti veri; compare con il primo tratto e scarica da fermo', () => {
  const shop = new FakeShop(GAME), start = shop.now, came: number[] = [], left: number[] = [], delivered: number[] = []
  let here = false, crates = 0
  run(shop, 700, ({ now, changes }, segments) => {
    if (segments.some(({ who }) => who === TRUCK) && !here) { here = true; came.push((now - start) / MINUTE) }
    for (const change of changes) {
      if (change.is === 'leave' && change.who === TRUCK) { here = false; left.push((now - start) / MINUTE) }
      if (change.is !== 'dock') continue
      const there = change.crates.filter((crate) => crate !== null).length
      if (there > crates) delivered.push((now - start) / MINUTE)
      crates = there
    }
  })
  // parte quanto basta per scaricare al minuto 26, e poi ogni due ore
  assert.deepEqual(came, [26, 146, 266, 386, 506, 626].map((at) => at - COMES))
  assert.deepEqual(left, came.map((at) => at + COMES + STAY + GOES))
  for (const at of new Set(delivered)) assert.ok(came.includes(at - COMES), `un collo compare al minuto ${at}`)
  assert.ok(new Set(delivered).size >= 5)
})

test('formati.md, 4: si cammina di una casella per volta, mai attraverso un muro o sopra un arredo', () => {
  const shop = new FakeShop(GAME), { structure, furniture } = shop.snapshot()
  const walls = new Set(structure.edges.filter(({ opens }) => !opens).map(({ edge }) => `${edge.col} ${edge.row} ${edge.side}`))
  const full = new Set(furniture.filter(({ now }) => getFurniture(now.model).stands === 'floor').flatMap(({ now: { place, model } }) => {
    const { width, depth } = getFurniture(model), [wide, deep] = place.facing % 2 ? [depth, width] : [width, depth]
    return Array.from({ length: wide * deep }, (_, i) => cellNumber({ ...place, col: place.col + (i % wide), row: place.row + Math.floor(i / wide) }))
  }))
  const cellAt = (x: number, z: number): Cell => ({ col: Math.floor(x) + 1, row: Math.floor(z) + 1, floor: 0 })
  const last = new Map<Slot, Segment>()
  let steps = 0
  run(shop, 400, ({ changes }, segments) => {
    for (const change of changes) if (change.is === 'enter') last.delete(change.who)
    for (const segment of segments) {
      if (segment.who === TRUCK) continue
      const from = cellAt(segment.fromX, segment.fromZ), before = last.get(segment.who)
      if (before && before.action === ACTION.walk) assert.deepEqual([segment.fromX, segment.fromZ], [before.toX, before.toZ], `${segment.who} salta da un punto all’altro`)
      last.set(segment.who, segment)
      if (segment.action !== ACTION.walk) continue
      const to = cellAt(segment.toX, segment.toZ), [first, second] = from.col < to.col || from.row < to.row ? [from, to] : [to, from]
      assert.equal(second.col - first.col + second.row - first.row, 1, `${segment.who} non va in una casella accanto`)
      assert.ok(!walls.has(`${second.col} ${second.row} ${second.row > first.row ? 'north' : 'west'}`), `${segment.who} attraversa un muro in (${second.col}, ${second.row})`)
      assert.ok(!full.has(cellNumber(to)), `${segment.who} cammina su un arredo in (${to.col}, ${to.row})`)
      steps++
    }
  })
  assert.ok(steps > 1000, `solo ${steps} caselle`)
})

test('formati.md, 5: tremila messaggi su uno stato completo danno lo stato completo di quel momento', () => {
  const shop = new FakeShop(GAME), full = () => ({ step: 0, pace: 1, ...shop.snapshot() })
  shop.apply({ do: 'time.pause', on: false })
  const play = new Playback(full()), seen = new Set<Change['is']>()
  let step = 0
  const send = (): void => {
    assert.ok(play.receive({ step: ++step, pace: 1, ...shop.takeFrame() }))
    play.tick(0.1, ({ is }) => seen.add(is))
  }
  for (let i = 0; i < 3000; i++) {
    if (i === 700) shop.apply({ do: 'owner.go', to: lot(4, 13) })
    if (i === 900) shop.apply({ do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(13, 2), facing: 2 }, cost: 15_000 })
    shop.advance(shop.now + 100)
    send()
  }
  // in pausa la vista recupera tutto, e i due negozi si possono confrontare
  shop.apply({ do: 'time.pause', on: true })
  send()
  for (let i = 0; i < 20; i++) play.tick(0.1, ({ is }) => seen.add(is))
  assert.ok(play.clock.still)
  assert.equal(play.broken, false)
  assert.equal(play.motion.lost, 0)
  const now = new ShopCopy(full())
  for (const key of ['balance', 'state', 'dock', 'cargo', 'prices', 'furniture', 'people'] as const) assert.deepEqual(play.shop[key], now[key], key)
  // la strada del proprietario si dice quando cambia: quella della vista può avere davanti le caselle già passate, che toglie chi disegna
  assert.deepEqual(play.shop.path.slice(play.shop.path.length - now.path.length), now.path)
  assert.ok(now.path.length > 0 || play.shop.path.length === 0)
  assert.deepEqual([...seen].sort(), ['balance', 'cargo', 'dock', 'enter', 'furniture', 'hands', 'icon', 'leave', 'line', 'mood', 'path', 'receipt', 'shelf'])
  // e anche le persone sono dove le mette uno stato completo appena aperto
  const other = new Playback(full())
  for (const [who, row] of other.rows) {
    const mine = play.rows.get(who)
    assert.ok(mine !== undefined, `manca ${who}`)
    other.motion.update(other.clock.time, 0)
    assert.ok(Math.hypot(play.motion.x[mine] - other.motion.x[row], play.motion.z[mine] - other.motion.z[row]) < 0.02, `${who} è altrove`)
    assert.equal(play.motion.action(mine), other.motion.action(row))
  }
})

test('formati.md, 5: in uno stato completo nessuno si muove «subito»: vale solo appena succede', () => {
  const shop = new FakeShop(GAME)
  let interrupted = 0
  run(shop, 200, (news, segments) => {
    interrupted += segments.filter(({ atOnce }) => atOnce).length
    assert.ok(readSegments(shop.snapshot()).every(({ atOnce }) => !atOnce))
  })
  assert.ok(interrupted > 10, `solo ${interrupted} gesti interrotti`)
})

test('formati.md, 4: un messaggio non passa mai i 4 kB, e in media ne pesa meno di 200 byte', () => {
  let biggest = 0, total = 0, count = 0
  run(new FakeShop(GAME), 600, (news) => {
    const bytes = news.count * SEGMENT_BYTES + JSON.stringify(news.changes).length
    biggest = Math.max(biggest, bytes)
    total += bytes
    count++
  })
  assert.ok(biggest < 4096, `il più grande è di ${biggest} byte`)
  assert.ok(total / count < 200, `in media ${total / count} byte`)
})

test('formati.md, 4: la strada del proprietario è ciò che resta, e si dice solo quando cambia', () => {
  const shop = new FakeShop(GAME), paths: number[][] = []
  shop.apply({ do: 'owner.go', to: lot(11, 13) })
  let steps = 0
  run(shop, 9, ({ changes }, segments) => {
    for (const change of changes) if (change.is === 'path') paths.push([...change.cells])
    steps += segments.filter(({ who, action }) => who === 0 && action === ACTION.walk).length
  })
  assert.equal(paths.length, 2)
  // la prima casella è quella in cui sta entrando, e non c'è; l'ultima è la meta
  assert.equal(paths[0].length, steps - 1)
  assert.deepEqual(paths[0].at(-1), cellNumber(lot(11, 13)))
  assert.deepEqual(paths[1], [])
})

// ---------------------------------------------------------------- il filo

test('formati.md, 9: si apre in pausa, e parte solo quando lo dice il giocatore', async (t) => {
  const { client, frames, wait, ask } = await connect(t)
  const opened = await ask(client.open({ start: GAME }), 10)
  assert.ok(opened.kind === 'opened' && opened.snapshot.paused && opened.snapshot.shop.name === 'Prova')
  await wait(2000)
  assert.equal(frames().length, 0)
  assert.deepEqual(await ask(client.send({ do: 'time.pause', on: false })), { ok: true })
  await wait(3000)
  const all = frames()
  assert.ok(all.length >= 29 && all.length <= 32, `${all.length} messaggi in tre secondi`)
  assert.deepEqual(all.map(({ step }) => step), all.map((_, i) => i + 1))
  assert.ok(all.every(({ paused }) => !paused))
  const passed = all[all.length - 1].now - opened.snapshot.now
  assert.ok(Math.abs(passed - 3000) <= 200, `in tre secondi veri sono passati ${passed / MINUTE} minuti`)
})

test('formati.md, 4: con la pagina nascosta il tempo è fermo, e il messaggio dice «in pausa»', async (t) => {
  const { client, frames, wait, ask } = await connect(t)
  await ask(client.open({ start: GAME }), 10)
  await ask(client.send({ do: 'time.pause', on: false }))
  await wait(500)
  client.visible(false)
  await wait(300)
  const last = frames().at(-1), count = frames().length
  assert.equal(last?.paused, true)
  await wait(60_000)
  assert.equal(frames().length, count)
  client.visible(true)
  await wait(300)
  const after = frames().at(-1)
  assert.equal(after?.paused, false)
  assert.ok(after && last && after.now - last.now <= 300, 'il tempo passato fuori non conta')
})

test('TECNICA 11: accetta ogni comando dopo un attimo, e a richiesta rifiuta con il motivo che si vuole', async (t) => {
  const { rules, client, ask, wait } = await connect(t)
  await ask(client.open({ start: GAME }), 10)
  let answered = false
  const reply = client.send({ do: 'shop.close' }).then((answer) => { answered = true; return answer })
  await wait(100)
  assert.equal(answered, false)
  assert.deepEqual(await ask(reply), { ok: true })

  rules.refuse({ code: 'money.short', missing: 12_000 })
  assert.deepEqual(await ask(client.send({ do: 'shop.close' })), { ok: false, why: { code: 'money.short', missing: 12_000 } })
  assert.deepEqual(await ask(client.send({ do: 'time.pause', on: false })), { ok: true })
  rules.refuse(null)
  const bought = await ask(client.send({ do: 'furniture.buy', model: 'fridge-double-door', place: { ...lot(12, 2), facing: 2 }, cost: 125_000 }))
  assert.ok(bought.ok && bought.made !== undefined)
  // questo lo rifiuta da sé: dentro uno scaffale non si va
  assert.deepEqual(await ask(client.send({ do: 'owner.go', to: lot(2, 2) })), { ok: false, why: { code: 'walk.noWay' } })
})

test('TECNICA 11: un arredo comprato è prima una sagoma, poi un pacco da montare', async (t) => {
  const { client, frames, ask, wait } = await connect(t)
  const opened = await ask(client.open({ start: GAME }), 10)
  const bought = await ask(client.send({ do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(12, 5), facing: 1 }, cost: 60_000 }))
  await wait(200)
  // in pausa si vede lo stesso, e il saldo è già sceso
  const [frame] = frames(), looks = () => frames().flatMap(({ changes }) => changes.flatMap((change) => (change.is === 'furniture' && change.now ? [change.now] : [])))
  assert.ok(opened.kind === 'opened' && bought.ok)
  assert.equal(frame.paused, true)
  assert.ok(frame.changes.some((change) => change.is === 'balance' && change.now === opened.snapshot.balance - 60_000))
  assert.deepEqual(looks().map(({ id, number, state }) => ({ id, number, state })), [{ id: bought.made, number: 3, state: 'ghost' }])
  await ask(client.send({ do: 'time.pause', on: false }))
  await wait(31_000)
  assert.deepEqual(looks().map(({ state }) => state), ['ghost', 'parcel'])
  assert.ok(frames().some(({ changes }) => changes.some((change) => change.is === 'icon' && change.icon === 'build')))
})

test('TECNICA 11: ogni pagina ha un esempio pieno e uno vuoto; da viva segue il negozio, e tace se non cambia niente', async (t) => {
  const { rules, client, ask, wait } = await connect(t)
  const opened = await ask(client.open({ start: GAME }), 10)
  assert.ok(opened.kind === 'opened')
  const id = opened.snapshot.furniture.find(({ slot }) => slot === FRIDGE)?.now.id
  assert.ok(id !== undefined)
  const pages: (FurniturePage | null)[] = [], gone: unknown[] = []
  const watched = client.watch<FurniturePage>({ page: 'furniture', of: id }, (page) => pages.push(page))
  client.watch({ page: 'furniture', of: 99_999 }, (page) => gone.push(page))
  await wait(1000)
  assert.equal(pages.length, 1)
  assert.deepEqual(gone, [null])
  assert.deepEqual(pages[0]?.shelves.map(({ units, holds }) => `${units}/${holds}`), ['8/8', '8/8', '8/8', '3/8', '0/8', '14/20', '20/20', '0/25', '6/20', '20/20'])
  await ask(client.send({ do: 'time.pause', on: false }))
  await wait(30_000)
  assert.ok(pages.length > 3, `${pages.length} pagine in mezzo minuto`)
  assert.ok((pages.at(-1)?.at ?? 0) > opened.snapshot.now)
  rules.show('full')
  await wait(200)
  assert.deepEqual(pages.at(-1), PAGES.furniture.full)
  rules.show('empty')
  await wait(200)
  assert.deepEqual(pages.at(-1), PAGES.furniture.empty)
  watched.stop()
  const count = pages.length
  rules.show(null)
  await wait(5000)
  assert.equal(pages.length, count)
})

test('TECNICA 11: «Costruisci» si può vedere com’è alla fine, con tutto il catalogo, e ogni pagina si può chiedere rotta: la barra no', async (t) => {
  const { rules, client, ask, wait } = await connect(t)
  await ask(client.open({ start: GAME }), 10)
  const builds: (BuildPage | null)[] = [], bars: (BarPage | null)[] = [], now = () => builds.at(-1)?.items ?? []
  client.watch<BuildPage>({ page: 'build' }, (page) => builds.push(page))
  client.watch<BarPage>({ page: 'bar' }, (page) => bars.push(page))
  await wait(200)
  assert.equal(now().length, 26)
  rules.show('later')
  await wait(200)
  assert.deepEqual(now().map(({ model }) => model), FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code)).map(({ id }) => id))
  // con 2.450 € quanto manca è vero anche qui
  assert.deepEqual(now().map(({ price, can }) => can.buy?.code === 'money.short' ? can.buy.missing : price > 245_000 ? 'manca' : 0), now().map(({ price }) => Math.max(0, price - 245_000)))
  rules.show('broken')
  await wait(200)
  assert.deepEqual(now(), [{}])
  assert.equal(bars.length, 1)
})

test('TECNICA 11: l’esempio pieno della scheda di un arredo è il frigo disegnato in SC-60', () => {
  const { full, empty } = PAGES.furniture, shop = new FakeShop(GAME)
  assert.deepEqual(full.shelves.map(({ product, units, holds }) => `${product} ${units}/${holds}`), [
    'fresh-milk 8/8', 'fresh-milk 8/8', 'fresh-milk 8/8', 'fresh-milk 3/8', 'fresh-milk 0/8', 'yogurt 14/20', 'yogurt 20/20', 'butter 0/25', 'mozzarella 6/20', 'cream 20/20',
  ])
  assert.deepEqual([full.model, full.number, full.says, full.paid, full.resale], ['fridge-double-door', 1, { code: 'product.missing', product: 'butter' }, 125_000, 37_500])
  assert.ok(empty.shelves.every(({ product, units, missing }) => product === null && units === 0 && !missing))
  // e il frigo 1 del negozio finto comincia da lì, tranne la merce che gli stanno portando
  const live = readPage(shop, { page: 'furniture', of: shop.piece(FRIDGE).look.id }) as FurniturePage
  const plain = ({ shelves, says, model, number, paid, resale }: FurniturePage) => ({ model, number, says, paid, resale, shelves: shelves.map(({ product, units, holds, missing }) => ({ product, units, holds, missing })) })
  assert.deepEqual(plain(live), plain(full))
  assert.throws(() => readPage(shop, { page: 'casa' }), /«casa» non c’è ancora/)
})

test('formati.md, 9: una copia salvata si riapre allo stesso punto; una che non è sua non si apre', async (t) => {
  const { client, news, ask, wait } = await connect(t)
  await ask(client.open({ start: GAME }), 10)
  await ask(client.send({ do: 'time.pause', on: false }))
  await wait(20_000)
  await ask(client.send({ do: 'owner.go', to: lot(11, 13) }))
  await wait(47_000)
  await ask(client.send({ do: 'time.pause', on: true }))
  const { bytes, summary } = await ask(client.save(PAGE), 10)
  client.resync()
  await wait(10)
  const before = news.at(-1)
  assert.ok(before?.kind === 'snapshot')
  assert.deepEqual([summary.shop, summary.now, summary.balance], ['Prova', before.snapshot.now, before.snapshot.balance])

  const second = createClient(() => {}, createFakeRules().openWire)
  t.after(() => second.close())
  const again = await ask(second.open({ saved: bytes }), 10)
  assert.ok(again.kind === 'opened')
  assert.deepEqual(again.page, PAGE)
  assert.deepEqual({ ...again.snapshot, step: 0, segments: readSegments(again.snapshot) }, { ...before.snapshot, step: 0, segments: readSegments(before.snapshot) })

  const third = createClient(() => {}, createFakeRules().openWire)
  t.after(() => third.close())
  assert.deepEqual(await ask(third.open({ saved: new TextEncoder().encode('{"format":1}') }), 10), { kind: 'cannotOpen', why: 'broken' })
})
