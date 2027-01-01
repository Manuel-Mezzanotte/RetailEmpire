// Ciò che si potrebbe sentire (docs/tecnica/negozio-3d.md, 7.8; AS-111, AS-119): quale rumore nasce, quando e dove. Quanto forte si sente lo
// decide `src/audio`. I numeri sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TRUCK_WAY } from '../../src/catalog'
import { cellNumber, lot } from '../../src/shared/basics'
import type { Change, PersonLook, Segment } from '../../src/shared/frame'
import { ACTION, TRUCK } from '../../src/shared/frame'
import type { SoundName } from '../../src/shared/sounds'
import { RealShop } from '../../src/stand-in/world'
import { openPage } from './page'
import { runningShop } from './running'
import { blockOf, frame, furniture, segment, snapshot, startStructure } from './shop'

const START = 480_000
/** Il centro di una casella del lotto, in metri. */
const middle = (col: number, row: number): { x: number; z: number } => ({ x: 48 + col - 0.5, z: 66 + row - 0.5 })
const person = (id: number, kind: PersonLook['kind'] = 'customer'): PersonLook => ({ id, kind, look: 1, wardrobe: 1, companions: 0 })
const shown = (who: number, kind?: PersonLook['kind']) => ({ who, person: person(100 + who, kind), holds: null, face: 'calm' as const, hurry: false })
const checkout = { slot: 52, now: furniture(54, 'checkout-compact', 1, [9, 9, 1]), icon: null }

/** Un negozio che va, guardato da vicino in quel punto. Il tempo passa con i messaggi, dieci al secondo. */
async function shop(more: Parameters<typeof snapshot>[0] = {}, view = { ...middle(9, 9), distance: 10, turn: 0 }) {
  const page = openPage()
  let step = 1, now = START
  await page.open(snapshot({ paused: false, now, ...more }))
  page.painter.camera.place(view)
  const run = (seconds: number, changes: readonly Change[] = [], segments: readonly Segment[] = []): void => {
    for (let i = 0; i < Math.round(seconds * 10); i++) { page.world.frame(frame(++step, now += 100, i ? [] : segments, i ? [] : changes)); page.frames(6) }
  }
  return {
    page, run, get now() { return now },
    /** Che cosa si potrebbe sentire dall'ultima volta. */
    heard(): Heard[] {
      const said = page.told('sound').map(({ name, at, from }) => ({ name, at, from }))
      page.events.length = 0
      return said
    },
  }
}
interface Heard { readonly name: SoundName; readonly at: { readonly x: number; readonly z: number } | null; readonly from: number }
const names = (heard: readonly Heard[]): SoundName[] => heard.map(({ name }) => name)
/** Chi va dritto da un punto a un altro, fra tanti secondi da adesso. */
const walk = (who: number, from: { x: number; z: number }, to: { x: number; z: number }, start: number, end: number): Segment => segment(who, { action: ACTION.walk, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end })

test('AS-111: ciò che nasce in un punto si dice solo guardandolo da vicino, e dice dove; la risposta a un clic e il camion sempre', async () => {
  const at = middle(9, 9)
  for (const [distance, away, wanted] of [[4, 0, true], [27, 0, true], [28, 0, false], [60, 0, false], [10, 9, true], [10, 10, false]] as const) {
    const { page, heard } = await shop({}, { x: at.x - away, z: at.z, distance, turn: 0 }), { noises } = page.painter.scene ?? assert.fail()
    heard()
    for (const name of ['scanner', 'sale', 'entranceDoor', 'build', 'ready'] as const) noises.hear(name, { ...at, floor: 0 })
    const spots = heard()
    assert.equal(spots.length, wanted ? 5 : 0, `a ${distance} metri, ${away} più in là`)
    for (const spot of spots) assert.deepEqual([spot.at, spot.from], [at, 0])
    for (const name of ['place', 'denied', 'truckArrive', 'truckLeave'] as const) noises.hear(name, { ...at, floor: 0 })
    assert.equal(heard().length, 4)
    // un altro piano non si vede
    noises.hear('sale', { ...at, floor: 1 })
    assert.deepEqual(heard(), [])
  }
})

test('AS-119: il campanello suona quando entra un cliente, non a ogni persona e non per il proprietario o per chi esce', async () => {
  // l'ingresso è fra le colonne 11 e 12, sopra la riga 12
  const out = middle(11, 14), inside = middle(11, 9), { run, heard } = await shop({ people: [shown(1, 'owner'), shown(2), shown(3), shown(4), shown(5), shown(6)], ...blockOf([
    walk(1, out, inside, 0, 2), walk(2, out, inside, 3, 5), walk(3, out, inside, 4, 6), walk(4, out, inside, 22, 24), walk(6, out, inside, 25, 27), walk(5, inside, out, 30, 32),
  ]) })
  heard()
  const rings: number[] = []
  for (let i = 1; i <= 340; i++) { run(0.1); if (names(heard()).includes('entranceDoor')) rings.push(i / 10) }
  // fra una volta e l'altra passano almeno venti secondi veri: chi entra prima non la fa suonare
  assert.equal(rings.length, 2, `ha suonato a ${rings.join(', ')} secondi`)
  assert.ok(rings[0] > 4 && rings[0] < 4.6 && rings[1] > 26 && rings[1] < 26.6, `ha suonato a ${rings.join(', ')} secondi`)
})

test('AS-119: il campanello tace appena il negozio apre, e quando si guarda da lontano; avvicinandosi suona al primo che entra', async () => {
  const out = middle(11, 14), inside = middle(11, 9), walks = (at: number): Segment[] => [walk(2, out, inside, at, at + 2), walk(3, out, inside, at + 4, at + 6)]
  const opening = await shop({ people: [shown(2), shown(3)], ...blockOf(walks(0)) })
  opening.heard()
  opening.run(8, [{ at: opening.now + 100, is: 'shop', state: 'open' }])
  assert.deepEqual(names(opening.heard()), ['shopOpen', 'entranceDoor'])
  const far = await shop({ people: [shown(2), shown(3)], ...blockOf(walks(0)) }, { ...middle(9, 9), distance: 40, turn: 0 })
  far.heard()
  far.run(3.5)
  assert.deepEqual(far.heard(), [])
  far.page.painter.camera.place({ ...middle(9, 9), distance: 10, turn: 0 })
  far.run(3)
  assert.deepEqual(names(far.heard()), ['entranceDoor'])
})

test('AS-119: si sentono l’incasso, l’arredo pronto, l’apertura e la chiusura; un muro che cambia, un muro dipinto e un arredo spostato no', async () => {
  const parcel = furniture(60, 'wall-shelf-small', 1, [6, 9, 2], { state: 'parcel', built: 0 }), other = furniture(61, 'wall-shelf-small', 3, [4, 9, 2], { state: 'parcel', built: 900 }), { run, heard, page } = await shop({ furniture: [checkout, { slot: 8, now: parcel, icon: null }, { slot: 9, now: other, icon: null }] })
  heard()
  const after = (...changes: readonly (Change extends infer One ? One extends { at: number } ? Omit<One, 'at'> : never : never)[]): SoundName[] => { const at = page.painter.scene ? page.painter.scene.play.clock.rules * 1000 : 0; run(0.6, changes.map((change) => ({ at, ...change }) as Change)); return names(heard()) }
  assert.deepEqual(after({ is: 'receipt', checkout: 52, total: 1300 }), ['sale'])
  assert.deepEqual(after({ is: 'furniture', slot: 8, now: { ...parcel, built: 500 } }), [])
  assert.deepEqual(after({ is: 'furniture', slot: 8, now: { ...parcel, state: 'ready' } }), ['ready'])
  // era già un pacco quando si è aperta la partita
  assert.deepEqual(after({ is: 'furniture', slot: 9, now: { ...other, state: 'ready' } }), ['ready'])
  // spostato, dipinto o riempito: era già pronto
  assert.deepEqual(after({ is: 'furniture', slot: 8, now: { ...parcel, state: 'ready', number: 2 } }), [])
  const structure = startStructure(), window = { ...structure, edges: structure.edges.map((one, i) => (i === 3 ? { ...one, piece: 'structure-window' } : one)) }, gone = { ...window, edges: window.edges.slice(1) }
  assert.deepEqual(after({ is: 'structure', structure: { ...structure, wallTints: [{ edge: structure.edges[0].edge, tints: [3, null] }] } }), [])
  assert.deepEqual(after({ is: 'structure', structure: window }), [])
  assert.deepEqual(after({ is: 'structure', structure: gone }), [])
  assert.deepEqual([after({ is: 'shop', state: 'closing' }), after({ is: 'shop', state: 'closed' }), after({ is: 'shop', state: 'open' })], [[], ['shopClose'], ['shopOpen']])
})

test('AS-117: quando arriva uno stato completo non si sente ciò che è cambiato intanto', async () => {
  const structure = startStructure(), built = { ...structure, edges: structure.edges.map((one, i) => (i === 3 ? { ...one, piece: 'structure-window' } : one)) }
  const parcel = furniture(60, 'wall-shelf-small', 1, [6, 9, 2], { state: 'parcel', built: 0 }), { page, run, heard } = await shop({ furniture: [{ slot: 8, now: parcel, icon: null }] })
  // intanto si è finito di montare, e una finestra ha preso il posto di un muro
  await page.open(snapshot({ paused: false, now: START, structure: built, furniture: [{ slot: 8, now: { ...parcel, state: 'ready' }, icon: null }] }))
  heard()
  run(0.6, [{ at: START + 100, is: 'structure', structure: { ...built, wallTints: [{ edge: built.edges[0].edge, tints: [3, null] }] } }, { at: START + 100, is: 'furniture', slot: 8, now: { ...parcel, state: 'ready', number: 2 } }])
  assert.deepEqual(heard(), [])
})

test('AS-111: apertura e chiusura riguardano tutto il negozio, e non nascono in nessun punto: si sentono da ovunque si guardi', async () => {
  const { run, heard, now } = await shop({}, { ...middle(1, 1), distance: 60, turn: 1 })
  heard()
  run(0.6, [{ at: now + 100, is: 'shop', state: 'closed' }])
  assert.deepEqual(heard(), [{ name: 'shopClose', at: null, from: 0 }])
})

test('AS-117: dopo un salto del browser non si sente tutto insieme ciò che è successo intanto', async () => {
  const { page, run, heard } = await shop({ furniture: [checkout] })
  heard()
  // la pagina è rimasta nascosta dieci secondi: i messaggi arrivano tutti insieme
  const at = START
  for (let i = 1; i <= 100; i++) page.world.frame(frame(i + 1, at + i * 100, [], i % 10 === 0 ? [{ at: at + i * 100, is: 'receipt', checkout: 52, total: 100 }] : []))
  page.freeze(10)
  page.frames(60)
  const sales = heard().length
  assert.ok(sales >= 1 && sales <= 2, `${sales} incassi in un secondo`)
  assert.equal(typeof run, 'function')
})

test('AS-119: una sagoma rossa cliccata dice «non si può», una verde si sente quando le regole dicono di sì; intanto altri clic non dicono niente', async () => {
  const { page, heard } = await shop({ furniture: [checkout] }), shelf = { model: 'wall-shelf-small' }
  const click = (col: number, row: number): void => { const { x, z } = middle(col, row); page.pointAt(x, z); page.frames(1); page.click(); page.frames(1) }
  page.world.hold(shelf)
  page.freeze(1)
  heard()
  // sopra la cassa non ci sta
  click(9, 9)
  assert.deepEqual(names(heard()), ['denied'])
  click(6, 9)
  assert.deepEqual([page.told('place').length, heard()], [1, []])
  click(6, 9)
  assert.deepEqual(heard(), [])
  page.world.answer({ ok: true, made: 70 })
  assert.deepEqual(names(heard()), ['place'])
  // le regole dicono di no a ciò che qui sembrava buono
  click(5, 9)
  heard()
  page.world.answer({ ok: false, why: { code: 'impossible' } })
  assert.deepEqual(names(heard()), ['denied'])
  // una risposta che non era per la sagoma non si sente
  page.world.answer({ ok: false, why: { code: 'impossible' } })
  assert.deepEqual(heard(), [])
})

test('AS-119: un pezzo di muro messo al suo posto resta muto, e anche quando le regole lo cambiano', async () => {
  const { page, heard, run } = await shop({}, { ...middle(5, 5), distance: 10, turn: 0 }), { x, z } = middle(5, 2)
  page.world.hold({ piece: 'structure-window' })
  page.freeze(1)
  page.pointAt(x, z - 0.4)
  page.frames(2)
  heard()
  page.click()
  assert.equal(page.told('place').length, 1)
  heard()
  page.world.answer({ ok: true })
  assert.deepEqual(heard(), [])
  const structure = startStructure(), here = { ...lot(5, 2), side: 'north' as const }
  run(0.6, [{ at: START + 100, is: 'structure', structure: { ...structure, edges: structure.edges.map((one) => (one.edge.side === 'north' && cellNumber(one.edge) === cellNumber(here) ? { ...one, piece: 'structure-window' } : one)) } }])
  assert.deepEqual(heard(), [])
})

/** Un viaggio del camion che comincia fra `start` secondi: i tratti sono quelli del catalogo, uno dopo l'altro. */
function trip(way: keyof typeof TRUCK_WAY, start: number): Segment[] {
  return TRUCK_WAY[way].map(({ from, to, lasts }) => segment(TRUCK, { action: ACTION.drive, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end: start += lasts / 1000 }))
}
const STOP = { x: 70, z: 75.5 }
test('AS-119: il camion si sente arrivare quando manca il tempo giusto perché la frenata cada mentre si ferma, e ripartire mentre si chiudono le porte, in modo che il motore si spenga alla fine della retromarcia', async () => {
  const { run, heard } = await shop({ ...blockOf([...trip('comes', 0), ...trip('goes', 20)]) }, { ...STOP, distance: 60, turn: 0 })
  heard()
  const when: (readonly [SoundName, number])[] = []
  for (let i = 1; i <= 300; i++) { run(0.1); for (const { name, at, from } of heard()) { when.push([name, i / 10]); assert.deepEqual(at, STOP); assert.ok(from < 0.2) } }
  assert.deepEqual(when.map(([name]) => name), ['truckArrive', 'truckLeave'])
  // si ferma dodici secondi dopo che è partito, e nel suono la frenata finisce dopo 7,2; uscendo, la retromarcia finisce dopo 8,3 e il suono dura 7,5
  assert.ok(Math.abs(when[0][1] - 4.8) < 0.4 && Math.abs(when[1][1] - 20.8) < 0.4, when.join(' '))
})
test('AS-116: il camion in pausa tace, e dopo riprende da dove è arrivato lui', async () => {
  const { page, run, heard, now } = await shop({ ...blockOf(trip('comes', 0)) }, { ...STOP, distance: 10, turn: 0 })
  run(8)
  assert.deepEqual(names(heard()), ['truckArrive'])
  await page.open(snapshot({ paused: true, now: now + 8_000, ...blockOf(trip('comes', -8)) }))
  heard()
  page.frames(120)
  assert.deepEqual(heard(), [])
  await page.open(snapshot({ paused: false, now: now + 8_000, ...blockOf(trip('comes', -8)) }))
  page.painter.camera.place({ ...STOP, distance: 10, turn: 0 })
  for (let i = 1; i <= 10; i++) { page.world.frame(frame(i + 1, now + 8_000 + i * 100, [], [])); page.frames(6) }
  const [again, ...others] = heard()
  assert.deepEqual([again.name, others.length], ['truckArrive', 0])
  assert.ok(Math.abs(again.from - 3.2) < 0.4, `riprende da ${again.from}`)
})

test('AS-112: cinque volte al secondo si dice da dove si guarda e quanti clienti ci sono lì intorno, anche in pausa; non contano il proprietario e chi è più in là di dieci metri', async () => {
  const still = (who: number, col: number, row: number): Segment => { const { x, z } = middle(col, row); return segment(who, { fromX: x, fromZ: z, toX: x, toZ: z }) }
  const page = openPage(), family = { ...shown(4), person: { ...person(104), companions: 2 } }
  await page.open(snapshot({ paused: true, people: [shown(1, 'owner'), shown(2), shown(3), family, shown(5)], ...blockOf([still(1, 9, 8), still(2, 8, 9), still(3, 10, 9), still(4, 9, 11), still(5, 20, 9)]) }))
  page.painter.camera.place({ ...middle(9, 9), distance: 10, turn: 0 })
  page.frames(40)
  page.events.length = 0
  page.frames(120)
  const ears = page.told('ears')
  assert.ok(ears.length >= 9 && ears.length <= 11, `${ears.length} volte in due secondi`)
  // due clienti da soli e una famiglia di tre
  assert.deepEqual(ears[5], { is: 'ears', ears: { ...middle(9, 9), distance: 10, turn: 0, people: 5 } })
})

test('AS-119, CL-86: alla cassa si sente un bip a ogni tocco della mano sul lettore, ogni 1,2 secondi, e non uno a pezzo', async () => {
  const rules = new RealShop('first-line', [[0.5, { do: 'owner.work', work: { kind: 'serve', station: 54 } }]]), shop = await runningShop(0, rules)
  shop.run(40)
  const bips = shop.heard.filter(({ name }) => name === 'scanner').map(({ time }) => time), gaps = bips.slice(1).map((time, i) => time - bips[i])
  assert.ok(bips.length >= 4, `${bips.length} bip`)
  assert.ok(gaps.every((gap) => gap > 1.15), `bip a distanza di ${gaps.map((gap) => gap.toFixed(2)).join(', ')} secondi`)
  assert.ok(gaps.some((gap) => gap < 1.25), 'chi ha tanti pezzi ne fa sentire più d’uno, uno ogni 1,2 secondi')
})

test('AS-119: montando si sente un gesto ogni 0,8 secondi', async () => {
  const building = await runningShop(0, new RealShop('first-furniture', []))
  building.run(1)
  const parcel = [...building.play.shop.furniture.values()].find(({ now }) => now.state === 'parcel') ?? assert.fail('non c’è un pacco da montare')
  assert.ok(building.rules.apply({ do: 'owner.work', work: { kind: 'build', furniture: parcel.now.id } }).ok)
  building.run(12)
  const strikes = building.heard.filter(({ name }) => name === 'build').map(({ time }) => time)
  assert.ok(strikes.length >= 6, `${strikes.length} colpi`)
  strikes.slice(1).forEach((time, i) => { assert.ok(Math.abs(time - strikes[i] - 0.8) < 0.03, `fra due colpi passano ${(time - strikes[i]).toFixed(2)} secondi`) })
})
