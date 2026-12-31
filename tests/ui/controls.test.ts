// Che cosa si sta facendo nel negozio, senza browser: qui il negozio e le regole sono finti, e rispondono quando lo dice la prova. Come si
// vede lo guardano shop.game.ts e placing.game.ts.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { RulesClient } from '@/runtime/client'
import type { Command } from '@/shared/commands'
import type { PageBase, PageRequest } from '@/shared/pages'
import type { Quote } from '@/shared/pages/build'
import type { Reason, Reply } from '@/shared/reasons'
import type { World, WorldEvent } from '@/shared/world'
import { createControls, type Beside } from '@/ui/game/controls'
import { createMemory } from '@/ui/memory'

const settled = (): Promise<void> => new Promise((done) => setImmediate(done))
const TAKEN: Reason = { code: 'place.taken', by: { id: 2, model: 'checkout-compact', number: 1 } }
const NO_WAY: Reason = { code: 'walk.noWay' }
const PLACE = { col: 3, row: 4, floor: 0, facing: 2 } as const
const FAR = { col: 9, row: 9, floor: 0 } as const
/** Il preventivo di una cassa da 600 € con 1.500 € in tasca (SC-E1). */
const QUOTE: Quote = {
  model: 'checkout-compact', price: 60_000, can: { buy: null }, after: 90_000, delivery: 120_000, building: 15_000, goes: 'sales', short: null,
}

function start(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const drawn: string[] = [], sent: Command[] = [], broken: unknown[] = [], at: [number, number][] = []
  const waiting: { answer(reply: Reply): void; fail(error: Error): void }[] = [], pages = new Map<PageRequest, (page: PageBase | null) => void>()
  const rules = {
    send(command: Command) {
      sent.push(command)
      return new Promise<Reply>((answer, fail) => waiting.push({ answer, fail }))
    },
    watch(request: PageRequest, show: (page: PageBase | null) => void) {
      pages.set(request, show)
      return { ask: () => {}, stop: () => pages.delete(request) }
    },
  } as unknown as RulesClient
  // ciò che si chiede al negozio, scritto: `hold {"model":"…"}`
  const world = new Proxy({}, { get: (_, what: string) => (...given: unknown[]) => void drawn.push([what, ...given.map((one) => JSON.stringify(one))].join(' ')) }) as World
  const memory = createMemory(), controls = createControls(rules, world, memory, (error) => broken.push(error)), atOnce = drawn.splice(0)
  controls.follow((x, y) => at.push([x, y]))
  const beside = (): Beside | null => controls.now().beside
  return {
    controls, memory, atOnce, sent, broken, beside, back: () => controls.now().back, wait: (ms: number) => t.mock.timers.tick(ms), open: () => controls.now().open,
    pages: () => [...pages.keys()].map(({ page, of }) => `${page} ${of}`),
    /** Dov'è la scritta. */
    where: () => at.at(-1),
    /** Perché no, se è questo che si legge accanto al puntatore. */
    why: () => { const now = beside(); return now && 'why' in now ? now.why?.code ?? 'va bene' : null },
    /** Ciò che si è chiesto al negozio dall'ultima volta. */
    drawn: () => drawn.splice(0),
    quote: (quote: Quote) => { for (const show of pages.values()) show({ page: 'build', at: 0, items: [], quote } as PageBase) },
    answer: (page: PageBase) => { for (const show of pages.values()) show(page) },
    async reply(answer: Reply | Error) {
      const next = waiting.shift() ?? assert.fail('nessuno aspetta una risposta')
      if (answer instanceof Error) next.fail(answer)
      else next.answer(answer)
      await settled()
    },
    hear: (event: WorldEvent) => controls.hear(event),
    pick: (thing: Extract<WorldEvent, { is: 'pick' }>['thing']) => controls.hear({ is: 'pick', thing, x: 1, y: 1 }),
    held: (why: Reason | null, x = 500) => controls.hear({ is: 'held', what: { model: 'checkout-compact' }, at: PLACE, why, x, y: 300 }),
    place: (again = false) => controls.hear({ is: 'place', what: { model: 'checkout-compact' }, at: PLACE, again, x: 500, y: 300 }),
    walk: () => controls.hear({ is: 'walkTo', cell: FAR, x: 640, y: 200 }),
  }
}

test('SC-03: aprire un riquadro chiude quello di prima, e il negozio lascia ciò che aveva in mano o di scelto', (t) => {
  const { controls, open, pick, drawn, pages } = start(t)
  assert.deepEqual(open(), { is: 'nothing' })
  controls.openTablet('build')
  assert.deepEqual(open(), { is: 'tablet', section: 'build' })
  controls.take('checkout-compact', 60_000)
  assert.deepEqual([open().is, drawn(), pages()], ['placing', ['hold {"model":"checkout-compact"}'], ['build checkout-compact']])
  pick({ furniture: 7, shelf: 3 })
  assert.deepEqual([open(), drawn(), pages()], [{ is: 'card', of: 7, shelf: 3 }, ['hold null', 'select {"furniture":7}'], []])
  pick({ furniture: 8 })
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: 8, shelf: null }, ['select {"furniture":8}']])
  controls.take('checkout-compact', 60_000)
  assert.deepEqual([open().is, drawn()], ['placing', ['select null', 'hold {"model":"checkout-compact"}']])
  controls.openTablet('build')
  assert.deepEqual([open().is, drawn()], ['tablet', ['hold null']])
  controls.close()
  pick({ furniture: 8 })
  drawn()
  controls.openTablet('build')
  assert.deepEqual([open().is, drawn()], ['tablet', ['select null']])
})

test('SC-03: con il tablet aperto un clic sul negozio è cominciato prima che si aprisse: non lo chiude, e non fa niente', (t) => {
  const { controls, open, pick, walk, sent, drawn } = start(t)
  controls.openTablet('build')
  pick({ cell: FAR })
  pick({ furniture: 7 })
  walk()
  assert.deepEqual([open(), sent, drawn()], [{ is: 'tablet', section: 'build' }, [], []])
  // chiuso il tablet valgono di nuovo
  controls.close()
  walk()
  pick({ furniture: 7 })
  assert.deepEqual([open().is, sent.length], ['card', 1])
})

test('SC-03: si chiude con la ✕ o con Esc, e con un clic sul negozio vuoto', (t) => {
  const { controls, open, pick } = start(t)
  assert.equal(controls.close(), false, 'non c’era niente da chiudere')
  controls.openTablet('build')
  assert.deepEqual([controls.close(), open().is], [true, 'nothing'])
  // ciò che non ha una scheda vale come il negozio vuoto: il pavimento
  pick({ furniture: 7 })
  pick({ cell: FAR })
  assert.equal(open().is, 'nothing')
})

test('SC-59, SC-64: cliccando un muro si apre la sua scheda, dal lato cliccato, e cliccando l’insegna la sua; nel negozio sono scelti', (t) => {
  const { open, pick, drawn } = start(t), wall = { wall: { col: 3, row: 4, floor: 0, side: 'north' }, side: 1 } as const
  pick(wall)
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: wall, shelf: null }, ['select {"wall":{"col":3,"row":4,"floor":0,"side":"north"},"side":1}']])
  pick({ sign: true })
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: 'sign', shelf: null }, ['select {"sign":true}']])
})

test('SC-36, SC-65: cliccando un cliente si apre la sua scheda; un arredo con lo stesso numero è un’altra cosa', (t) => {
  const { controls, open, pick, drawn } = start(t)
  pick({ person: 7 })
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: { person: 7 }, shelf: null }, ['select {"person":7}']])
  pick({ furniture: 7 })
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: 7, shelf: null }, ['select {"furniture":7}']])
  // da un'altra pagina la vista ci va (SC-04)
  controls.go({ to: 'card', of: { person: 7 } }, null)
  assert.deepEqual([open(), drawn()], [{ is: 'card', of: { person: 7 }, shelf: null }, ['select {"person":7}', 'flyTo {"person":7}']])
})

test('lo stato del negozio apre la sua finestrella e la chiude; con lei aperta un clic sul negozio vuoto, Esc o un’altra finestrella la chiudono', (t) => {
  const { controls, open, pick } = start(t)
  controls.toggleOpening()
  assert.deepEqual(open(), { is: 'opening', show: 'now' })
  controls.toggleOpening()
  assert.deepEqual(open(), { is: 'nothing' })
  for (const [leave, then] of [[() => controls.close(), 'nothing'], [() => pick({ cell: FAR }), 'nothing'], [() => controls.toggleNotices(), 'notices'], [() => controls.openTablet('build'), 'tablet']] as const) {
    controls.toggleOpening()
    leave()
    assert.equal(open().is, then)
  }
})

test('SC-137: mentre il tempo corre c’è solo la sua finestrella, e non si apre né si comanda niente; arrivati, lì si legge il riepilogo', (t) => {
  const { controls, memory, sent, open, pick, hear, wait } = start(t), now = (): unknown => controls.now().skipping
  // chi l'ha chiusa appena premuto «Salta» la ritrova
  controls.skipping(1_000, 9_000)
  assert.deepEqual([open(), now()], [{ is: 'opening', show: 'now' }, { from: 1_000, now: 1_000, until: 9_000 }])
  controls.skipping(4_000, 9_000)
  for (const gesture of [
    () => controls.close(), () => controls.toggleOpening(), () => controls.toggleNotices(), () => controls.openTablet('build'), () => pick({ furniture: 7 }), () => controls.take('checkout-compact', 60_000),
    () => controls.go({ to: 'products', at: { page: 'cart' } }, null), () => hear({ is: 'walkTo', cell: FAR, x: 1, y: 1 }),
  ]) gesture()
  assert.deepEqual([open(), now(), sent, controls.now().beside], [{ is: 'opening', show: 'now' }, { from: 1_000, now: 4_000, until: 9_000 }, [], null])
  assert.equal(memory.now().products.page, 'order', 'il tablet, chiuso, ha cambiato pagina')
  controls.skipped()
  assert.deepEqual([open(), now()], [{ is: 'opening', show: 'skipped' }, null])
  // da qui si torna a fare tutto, e lo stato chiude anche il riepilogo
  controls.toggleOpening()
  assert.equal(open().is, 'nothing')
  // uno stato completo che arriva da solo, senza un salto, non apre niente
  controls.skipped()
  assert.equal(open().is, 'nothing')
  wait(1_000)
})

test('SC-03: il secondo clic di un doppio clic cade sul negozio che c’era sotto, e lì non sceglie e non chiude niente; altrove, o dopo mezzo secondo, è un altro clic', (t) => {
  const { controls, open, hear, wait } = start(t), at = { x: 640, y: 200 }
  const pick = (thing: Extract<WorldEvent, { is: 'pick' }>['thing'], x = at.x, y = at.y): void => hear({ is: 'pick', thing, x, y })
  // un nome apre una scheda, la ✕ la chiude: in tutti e due i casi lì è rimasto il negozio
  for (const press of [() => controls.go({ to: 'card', of: 7 }, 'Burro'), () => controls.close()]) {
    press()
    controls.clicked(at)
    const after = open()
    wait(499)
    pick({ furniture: 8 })
    pick({ cell: FAR }, at.x + 6, at.y - 8)
    assert.deepEqual(open(), after)
    wait(1)
    pick({ furniture: 8 })
    assert.deepEqual(open(), { is: 'card', of: 8, shelf: null })
    controls.clicked(at)
    pick({ furniture: 9 }, at.x + 11, at.y)
    assert.deepEqual(open(), { is: 'card', of: 9, shelf: null })
  }
})

test('SC-36: un clic apre anche la scheda dello scarico, del camion e del proprietario, e nel negozio resta scelto quello', (t) => {
  const { open, pick, drawn } = start(t)
  for (const [of, thing] of [['dock', { dock: true }], ['truck', { truck: true }], ['owner', { owner: true }]] as const) {
    pick(thing)
    assert.deepEqual([open(), drawn()], [{ is: 'card', of, shelf: null }, [`select ${JSON.stringify(thing)}`]])
  }
  pick({ cell: FAR })
  assert.deepEqual([open(), drawn()], [{ is: 'nothing' }, ['select null']])
})

test('SC-04: da una pagina si va a vedere una cosa nel negozio; «‹» riapre il tablet nello stesso punto, e la vista resta dov’è', (t) => {
  const { controls, memory, open, back, drawn } = start(t)
  controls.openTablet('products')
  memory.keep('products', { group: 'dept-chilled', first: 8 })
  const { products } = memory.now()
  controls.go({ to: 'card', of: 7, shelf: 3 }, 'Banco frigo')
  assert.deepEqual([open(), back(), drawn()], [{ is: 'card', of: 7, shelf: 3 }, 'Banco frigo', ['select {"furniture":7}', 'flyTo {"furniture":7}']])
  // intanto il tablet si è mosso: tornando si ritrova com'era quando lo si è lasciato
  memory.keep('products', { page: 'stockroom', group: null, first: 0 })
  controls.back()
  assert.deepEqual([open(), back(), memory.now().products, drawn()], [{ is: 'tablet', section: 'products' }, null, products, ['select null']])
  controls.back()
  assert.equal(open().is, 'tablet', 'non c’era più niente a cui tornare')
})

test('SC-04: di salto in salto la strada si rifà all’indietro, un passo alla volta, e il carrello non torna com’era', (t) => {
  const { controls, memory, open, back, pick } = start(t), at = (): unknown => [open(), memory.now().products.page, memory.now().build.category]
  pick({ furniture: 7, shelf: 2 })
  controls.go({ to: 'products', at: { page: { of: 'spaghetti' } } }, 'Scaffale 1')
  assert.deepEqual([at(), back()], [[{ is: 'tablet', section: 'products' }, { of: 'spaghetti' }, 'all'], 'Scaffale 1'])
  memory.keep('cart', { lines: [{ product: 'spaghetti', crates: 1 }] })
  controls.go({ to: 'products', at: { page: 'cart' } }, 'Spaghetti')
  controls.go({ to: 'build', at: { category: 'stockroom' } }, 'Carrello')
  assert.deepEqual([at(), back()], [[{ is: 'tablet', section: 'build' }, 'cart', 'stockroom'], 'Carrello'])
  controls.back()
  assert.deepEqual([at(), back()], [[{ is: 'tablet', section: 'products' }, 'cart', 'stockroom'], 'Spaghetti'])
  controls.back()
  assert.deepEqual([at(), back()], [[{ is: 'tablet', section: 'products' }, { of: 'spaghetti' }, 'stockroom'], 'Scaffale 1'])
  assert.deepEqual(memory.now().cart.lines, [{ product: 'spaghetti', crates: 1 }])
  controls.back()
  assert.deepEqual([open(), back()], [{ is: 'card', of: 7, shelf: 2 }, null])
})

test('SC-04: chi apre qualcosa da sé comincia una strada nuova', (t) => {
  const { controls, back, pick, wait } = start(t)
  const ways: readonly (() => unknown)[] = [
    () => controls.openTablet('build'), () => controls.close(), () => controls.take('checkout-compact', 60_000), () => controls.move({ id: 7, model: 'checkout-compact', number: 1 }),
    () => controls.go({ to: 'products', at: { page: 'stockroom' } }, null),
    // un clic nel negozio, con la scheda aperta da un salto
    ...[{ furniture: 8 }, { cell: FAR }].map((thing) => () => { controls.go({ to: 'card', of: 7 }, 'Magazzino'); wait(1_000); pick(thing) }),
  ]
  for (const [index, alone] of ways.entries()) {
    controls.go({ to: 'products', at: { page: 'cart' } }, 'Dispensa')
    assert.equal(back(), 'Dispensa')
    // un doppio clic è passato da un pezzo
    wait(1_000)
    alone()
    assert.equal(back(), null, `strada ${index}`)
  }
})

test('SC-126: gli avvisi che la finestrella ha mostrato sono letti quando la si chiude, in qualunque modo; «Mostra» non la chiude', (t) => {
  const { controls, open, pick, sent, wait } = start(t)
  const reads = (): unknown => sent.splice(0).map((command) => (command.do === 'notice.read' ? command.notices : command.do))
  for (const close of [() => controls.close(), () => pick({ cell: FAR }), () => controls.openTablet('build'), () => controls.toggleNotices(), () => controls.goToNotice({ id: 4, since: 0, goTo: { furniture: 7 } }, 'Avvisi')]) {
    controls.openNotices()
    controls.saw({ id: 4, since: 0 })
    controls.saw({ id: 9, since: 0 })
    controls.showWeek(true)
    controls.saw({ id: 4, since: 0 })
    assert.deepEqual([open(), reads()], [{ is: 'notices', week: true }, []])
    wait(1_000)
    close()
    assert.deepEqual(reads(), [[4, 9]])
    controls.close()
    assert.deepEqual(reads(), [], 'si dice una volta sola')
  }
})

test('SC-126, SC-127, SC-04: un clic su un avviso lo legge e porta lì; dalla finestrella ci si torna, com’era', (t) => {
  const { controls, open, back, sent, drawn } = start(t)
  // dalla riga sotto la campana: non c'è una pagina a cui tornare
  controls.goToNotice({ id: 4, since: 0, goTo: { furniture: 7 } }, null)
  assert.deepEqual([open(), back(), drawn(), sent.splice(0)], [{ is: 'card', of: 7, shelf: null }, null, ['select {"furniture":7}', 'flyTo {"furniture":7}'], [{ do: 'notice.read', notices: [4] }]])
  controls.openNotices()
  controls.showWeek(true)
  controls.goToNotice({ id: 5, since: 0, goTo: { page: { page: 'stockroom' } } }, 'Avvisi')
  assert.deepEqual([open(), back()], [{ is: 'tablet', section: 'products' }, 'Avvisi'])
  controls.back()
  assert.deepEqual([open(), back()], [{ is: 'notices', week: true }, null])
  // da nessuna parte: non succede niente
  controls.goToNotice({ id: 6, since: 0, goTo: {} }, 'Avvisi')
  assert.deepEqual([open().is, sent.splice(0)], ['notices', [{ do: 'notice.read', notices: [5] }]])
  // uno che aggiunge la pagina: le regole non lo conoscono, e non sanno che farsene
  controls.goToNotice({ id: -1, since: 0, goTo: { page: { page: 'settings' } } }, 'Avvisi')
  assert.deepEqual([open(), back(), sent], [{ is: 'tablet', section: 'settings' }, 'Avvisi', []])
})

test('SC-154, SC-131: «Il computer fa fatica» porta a «Gioco», e scelta un’altra qualità non c’è più; l’ingranaggio apre sempre «Partita»', (t) => {
  const { controls, hear, memory } = start(t), page = (): string => memory.now().settings.page
  assert.equal(controls.now().slow, false)
  hear({ is: 'slow', fps: 14 })
  assert.equal(controls.now().slow, true)
  controls.goToNotice({ id: -3, since: 0, goTo: { page: { page: 'settings', show: 'general' } } }, null)
  assert.equal(page(), 'general')
  controls.newQuality()
  assert.equal(controls.now().slow, false)
  controls.close()
  controls.openTablet('settings')
  assert.equal(page(), 'game')
})

test('un avviso che aggiunge la pagina si segna letto qui, quando si chiude la finestrella o ci si clicca, e alle regole non arriva', (t) => {
  const { controls, sent } = start(t), failing = { id: -1, since: 500, goTo: { page: { page: 'settings' } } }
  controls.openNotices()
  controls.saw(failing)
  controls.saw({ id: 4, since: 0 })
  assert.deepEqual([controls.now().readHere, sent], [{}, []])
  controls.close()
  assert.deepEqual([controls.now().readHere, sent.splice(0)], [{ '-1': 500 }, [{ do: 'notice.read', notices: [4] }]])
  controls.goToNotice({ ...failing, since: 900 }, null)
  assert.deepEqual([controls.now().readHere, sent], [{ '-1': 900 }, []])
})

test('SC-42: un clic compra l’arredo al prezzo che si legge, una volta sola, e poi in mano non resta niente', async (t) => {
  const { controls, open, sent, reply, place, quote, drawn, pages } = start(t)
  controls.take('checkout-compact', 55_000)
  quote(QUOTE)
  drawn()
  place()
  assert.deepEqual(sent, [{ do: 'furniture.buy', model: 'checkout-compact', place: PLACE, cost: 60_000 }])
  await reply({ ok: true })
  assert.deepEqual([open().is, drawn(), pages(), sent.length], ['nothing', ['answer {"ok":true}', 'hold null'], [], 1])
})

test('SC-42: con Maiusc ne resta in mano un altro uguale, e il suo preventivo continua ad arrivare', async (t) => {
  const { controls, open, sent, reply, place, quote, drawn } = start(t)
  controls.take('checkout-compact', 60_000)
  quote(QUOTE)
  drawn()
  place(true)
  await reply({ ok: true })
  assert.deepEqual([open().is, drawn()], ['placing', ['answer {"ok":true}']])
  quote({ ...QUOTE, after: 30_000 })
  const now = open()
  assert.ok(now.is === 'placing' && now.quote?.after === 30_000)
  place()
  await reply({ ok: true })
  assert.deepEqual([open().is, sent.length], ['nothing', 2])
})

// il codice di SC-43 arriva con il pulsante «Sposta» della scheda
test('spostando: in mano c’è l’arredo che c’è già, un clic lo posa gratis e la mano resta vuota, anche con Maiusc', async (t) => {
  const { controls, open, sent, reply, held, why, place, pick, drawn, pages } = start(t), what = { id: 7, model: 'checkout-compact', number: 2 }
  pick({ furniture: 7 })
  drawn()
  // non costa niente: non c'è un preventivo da chiedere
  controls.move(what)
  assert.deepEqual([open(), drawn(), pages()], [{ is: 'moving', what }, ['select null', 'hold {"model":"checkout-compact","moving":7}'], []])
  held(TAKEN)
  assert.equal(why(), 'place.taken')
  held(null)
  assert.equal(why(), 'va bene')
  // rifiutato all'ultimo istante, resta in mano
  place(true)
  await reply({ ok: false, why: NO_WAY })
  assert.deepEqual([open().is, drawn()], ['moving', ['answer {"ok":false,"why":{"code":"walk.noWay"}}']])
  place(true)
  await reply({ ok: true })
  assert.deepEqual([open().is, drawn(), why()], ['nothing', ['answer {"ok":true}', 'hold null'], null])
  const command = { do: 'furniture.move', furniture: 7, place: PLACE }
  assert.deepEqual(sent, [command, command])
})

test('CO-67: spostando, con Esc non parte nessun comando; una risposta che arriva tardi non toglie di mano ciò che si è preso dopo', async (t) => {
  const { controls, open, sent, reply, place, drawn } = start(t), what = { id: 7, model: 'checkout-compact', number: 2 }, other = { id: 9, model: 'fridge-double-door', number: 1 }
  controls.move(what)
  assert.deepEqual([controls.close(), open().is, sent], [true, 'nothing', []])
  controls.move(what)
  place()
  controls.move(other)
  drawn()
  await reply({ ok: true })
  assert.deepEqual([open(), drawn()], [{ is: 'moving', what: other }, ['answer {"ok":true}']])
})

test('con Esc la sagoma sparisce, e non si paga niente', (t) => {
  const { controls, open, sent, held, beside, drawn } = start(t)
  controls.take('checkout-compact', 60_000)
  held(null)
  drawn()
  assert.equal(controls.close(), true)
  assert.deepEqual([open().is, beside(), sent, drawn()], ['nothing', null, [], ['hold null']])
  // un movimento già partito quando la mano si è svuotata non riporta la scritta
  held(null)
  assert.equal(beside(), null)
})

test('un acquisto rifiutato: il negozio lo sa, e in mano resta tutto com’era', async (t) => {
  const { controls, open, reply, place, drawn } = start(t)
  controls.take('checkout-compact', 60_000)
  drawn()
  place()
  await reply({ ok: false, why: TAKEN })
  assert.deepEqual([open().is, drawn()], ['placing', [`answer ${JSON.stringify({ ok: false, why: TAKEN })}`]])
})

test('una risposta che arriva quando si sta già facendo altro non chiude ciò che si è aperto', async (t) => {
  const { controls, open, reply, place } = start(t)
  controls.take('checkout-compact', 60_000)
  place()
  controls.openTablet('build')
  await reply({ ok: true })
  assert.equal(open().is, 'tablet')
  // e nemmeno la sagoma nuova, se se n'è presa subito un'altra
  controls.take('checkout-compact', 60_000)
  place()
  controls.take('wall-shelf-small', 15_000)
  await reply({ ok: true })
  const now = open()
  assert.ok(now.is === 'placing' && now.model === 'wall-shelf-small', JSON.stringify(now))
})

test('SC-41: accanto alla sagoma si legge che va bene, o perché no; se si sposta e basta la scritta la segue e non cambia', (t) => {
  const { controls, beside, why, held, hear, where } = start(t)
  controls.take('checkout-compact', 60_000)
  let told = 0
  controls.watch(() => { told++ })
  held(null, 500)
  assert.deepEqual([beside()?.is, why(), told], ['ghost', 'va bene', 1])
  held(null, 520)
  held(null, 540)
  assert.deepEqual([told, where()], [1, [540, 300]])
  held(TAKEN, 560)
  held({ ...TAKEN }, 580)
  assert.deepEqual([why(), told, where()], ['place.taken', 2, [580, 300]])
  // fuori dal negozio la sagoma non c'è, e nemmeno la scritta
  hear({ is: 'held', what: { model: 'checkout-compact' }, at: null, why: null, x: 0, y: 0 })
  assert.equal(beside(), null)
})

test('SC-39: un rifiuto si legge dove si è cliccato, e resta 4 secondi veri', async (t) => {
  const { walk, beside, why, reply, where, wait, sent } = start(t)
  walk()
  assert.deepEqual([sent, beside()], [[{ do: 'owner.go', to: FAR }], null])
  await reply({ ok: false, why: NO_WAY })
  assert.deepEqual([beside()?.is, why(), where()], ['refusal', 'walk.noWay', [640, 200]])
  wait(3_999)
  assert.equal(beside()?.is, 'refusal')
  wait(1)
  assert.equal(beside(), null)
})

test('SC-39: con due clic svelti arrivano due rifiuti: si legge l’ultimo, e per tutto il suo tempo', async (t) => {
  const { hear, walk, beside, why, reply, where, wait } = start(t)
  walk()
  hear({ is: 'walkTo', cell: FAR, x: 700, y: 210 })
  await reply({ ok: false, why: NO_WAY })
  wait(1_000)
  await reply({ ok: false, why: TAKEN })
  assert.deepEqual([why(), where()], ['place.taken', [700, 210]])
  wait(3_999)
  assert.equal(beside()?.is, 'refusal')
  wait(1)
  assert.equal(beside(), null)
})

test('SC-39: il rifiuto di un pulsante si legge sopra di lui, e quello nel negozio accanto al puntatore', async (t) => {
  const { controls, sent, reply, beside, where, wait, walk } = start(t), build: Command = { do: 'owner.work', work: { kind: 'build', furniture: 7 } }
  const above = (): boolean | null => { const now = beside(); return now?.is === 'refusal' ? now.above : null }
  controls.give(build, { x: 950, y: 180 })
  assert.deepEqual([sent, beside()], [[build], null])
  await reply({ ok: true })
  assert.equal(beside(), null)
  controls.give(build, { x: 950, y: 180 })
  await reply({ ok: false, why: NO_WAY })
  assert.deepEqual([above(), where()], [true, [950, 180]])
  wait(3_999)
  assert.equal(above(), true)
  wait(1)
  assert.equal(beside(), null)
  // un altro pulsante lo toglie subito
  controls.give(build, { x: 950, y: 180 })
  await reply({ ok: false, why: NO_WAY })
  walk()
  assert.equal(beside(), null)
  // due rifiuti di fila, con lo stesso motivo: cambia il posto
  controls.give(build, { x: 950, y: 180 })
  await reply({ ok: false, why: NO_WAY })
  assert.deepEqual([above(), where()], [false, [640, 200]])
  await reply({ ok: false, why: NO_WAY })
  assert.deepEqual([above(), where()], [true, [950, 180]])
  controls.give(build, { x: 950, y: 180 })
  assert.equal(beside(), null)
})

test('chi preme un pulsante sa quando le regole hanno risposto, e se hanno detto di sì', async (t) => {
  const { controls, sent, reply } = start(t), heard: boolean[] = [], order: Command = { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 }
  for (const answer of [{ ok: true }, { ok: false, why: NO_WAY }] as const) {
    controls.give(order, { x: 950, y: 180 }, (done) => heard.push(done))
    assert.equal(heard.length, sent.length - 1, 'lo sa prima che rispondano')
    await reply(answer)
  }
  assert.deepEqual([sent, heard], [[order, order], [true, false]])
})

test('SC-39: se si fa altro il rifiuto se ne va subito; se si muove il mouse e basta, resta', async (t) => {
  const { controls, hear, walk, pick, beside, reply, wait } = start(t)
  const refused = async (): Promise<void> => {
    walk()
    await reply({ ok: false, why: NO_WAY })
    assert.equal(beside()?.is, 'refusal')
  }
  await refused()
  hear({ is: 'over', thing: null, about: null, x: 1, y: 1 })
  assert.equal(beside()?.is, 'refusal')
  for (const act of [() => controls.openTablet('build'), () => void controls.close(), () => controls.turn(), () => pick({ furniture: 7 }), walk]) {
    await refused()
    act()
    assert.equal(beside(), null, String(act))
    controls.close()
  }
  await reply({ ok: true })
  // e i quattro secondi del rifiuto di prima non accorciano quello dopo
  await refused()
  wait(3_000)
  await refused()
  wait(3_999)
  assert.equal(beside()?.is, 'refusal')
})

test('passando sopra si sa di che cosa si tratta, e su che ripiano; un rifiuto passa davanti, e poi si rilegge il nome', async (t) => {
  const { hear, walk, beside, reply, wait } = start(t)
  const about = { id: 7, model: 'wall-shelf-small', number: 1, place: PLACE, state: 'ready', shelves: [] } as const
  hear({ is: 'over', thing: { furniture: 7, shelf: 2 }, about, x: 10, y: 20 })
  const now = beside()
  assert.ok(now?.is === 'thing' && now.shelf === 2 && now.about === about)
  walk()
  await reply({ ok: false, why: NO_WAY })
  assert.equal(beside()?.is, 'refusal')
  wait(4_000)
  assert.equal(beside()?.is, 'thing')
  hear({ is: 'over', thing: null, about: null, x: 10, y: 20 })
  assert.equal(beside(), null)
})

test('SC-35: con il mouse fermo il nome se ne va dopo cinque secondi, e non torna quando il cliente che passava si sposta; torna se il mouse si muove, o se c’è un numero nuovo', (t) => {
  const { beside, wait, hear } = start(t), about = { piece: 'wall-with-window' }, thing = { furniture: 7, shelf: 1 }
  const over = (x: number, on = true): void => hear({ is: 'over', thing: on ? thing : { person: 3 }, about: on ? about : null, x, y: 300 })
  over(500)
  wait(4_000)
  over(500)
  assert.equal(beside()?.is, 'thing')
  wait(1_000)
  assert.equal(beside(), null)
  over(500, false)
  over(500)
  assert.equal(beside(), null)
  over(501)
  assert.equal(beside()?.is, 'thing')
  wait(5_000)
  assert.equal(beside(), null)
  hear({ is: 'over', thing, about: { crates: 2 }, x: 501, y: 300 })
  assert.equal(beside()?.is, 'thing')
})

test('SC-14: «Prodotti» si riapre su «Ordini inviati» se ce n’è ancora uno; se sono arrivati tutti, su «Ordina»', (t) => {
  const { controls, memory, answer } = start(t), reopened = (sent: number): unknown => {
    memory.keep('products', { page: 'sent' })
    controls.openTablet('products')
    answer({ page: 'order', at: 0, items: [], sent } as PageBase)
    return memory.now().products.page
  }
  assert.deepEqual([reopened(1), reopened(0)], ['sent', 'order'])
})

test('il negozio sa quanto coprono le due barre prima ancora di aprirsi, e poi quanto copre la scheda', (t) => {
  const { controls, atOnce, drawn } = start(t)
  assert.deepEqual(atOnce, ['covered {"top":44,"bottom":56,"left":0,"right":0}'])
  controls.covered(352)
  assert.deepEqual(drawn(), ['covered {"top":44,"bottom":56,"left":0,"right":352}'])
})

test('i comandi della vista: all’inizio i muri sono bassi e la griglia è spenta, e ognuno si accende e si spegne da solo', (t) => {
  const { controls, drawn } = start(t)
  assert.deepEqual([controls.now().wallsUp, controls.now().grid], [false, false])
  controls.toggleWalls()
  controls.toggleGrid()
  controls.toggleWalls()
  assert.deepEqual(drawn(), [
    'view {"floor":0,"walls":"high","from":"inside","grid":false}', 'view {"floor":0,"walls":"high","from":"inside","grid":true}', 'view {"floor":0,"walls":"low","from":"inside","grid":true}',
  ])
  assert.deepEqual([controls.now().wallsUp, controls.now().grid], [false, true])
})

test('AS-56: «Fuori» chiude l’edificio e lo riapre; si riapre da solo per ciò che si fa o si guarda dentro, non per ciò che sta fuori', (t) => {
  const { controls, drawn, open } = start(t), outside = (): boolean => controls.now().outside
  controls.toggleOutside()
  controls.toggleOutside()
  assert.deepEqual(drawn(), ['view {"floor":0,"walls":"low","from":"outside","grid":false}', 'view {"floor":0,"walls":"low","from":"inside","grid":false}'])
  const stays: Record<string, () => void> = {
    'tutto il negozio': () => controls.flyTo('all'), 'la zona di scarico': () => controls.flyTo({ dock: true }), 'il camion': () => controls.flyTo({ truck: true }), 'l’insegna': () => controls.flyTo({ sign: true }), 'il tablet': () => controls.openTablet('build'),
  }
  const opens: Record<string, () => void> = {
    '«Tu»': () => controls.flyTo('owner'), 'un arredo': () => controls.flyTo({ furniture: 7 }), 'un arredo in mano': () => controls.take('checkout-compact', 60_000), 'un avviso di dentro': () => controls.go({ to: 'card', of: 7 }, null), 'un avviso sul negozio': () => controls.go({ to: 'shop' }, null), '«Muri»': () => controls.toggleWalls(),
  }
  for (const [what, act] of [...Object.entries(stays), ...Object.entries(opens)]) {
    if (!outside()) controls.toggleOutside()
    act()
    assert.equal(outside(), what in stays, what)
    if (open().is !== 'nothing') controls.close()
  }
  assert.equal(controls.now().wallsUp, true, 'da fuori «Muri» riapre con i muri alti')
})

test('se le regole si rompono l’errore arriva a chi deve saperlo; chiusa la partita, non si aspetta e non si dice più niente', async (t) => {
  const { controls, reply, broken, walk, pages, beside, wait } = start(t)
  controls.pause(false)
  await reply(new Error('le regole si sono fermate'))
  assert.equal(broken.length, 1)
  controls.give({ do: 'owner.stop' }, { x: 1, y: 1 })
  await reply(new Error('le regole si sono fermate'))
  assert.equal(broken.length, 2)
  controls.take('checkout-compact', 60_000)
  walk()
  await reply({ ok: false, why: NO_WAY })
  let told = 0
  controls.watch(() => { told++ })
  controls.end()
  wait(10_000)
  assert.deepEqual([pages(), told, beside()?.is], [[], 0, 'refusal'])
})
