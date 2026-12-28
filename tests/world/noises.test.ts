// Ciò che si potrebbe sentire (docs/tecnica/negozio-3d.md, 7.8; AS-111, AS-119): quale rumore nasce, quando, quanto vicino al centro della
// vista e da che parte. Chi decide se si sente è `src/audio`. I numeri sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellNumber, lot } from '../../src/shared/basics'
import { Mixer } from '../../src/audio/mixer'
import { lucky } from '../../src/audio/synth'
import type { Command } from '../../src/shared/commands'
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
    /** Che cosa si è sentito dall'ultima volta, senza le persone che camminano: quelle le guarda la loro prova. */
    heard(all = false): (readonly [name: SoundName, near: number, side: number])[] {
      const said = page.told('sound').map(({ name, near, side }) => [name, near, Math.round(side * 100) / 100] as const).filter(([name]) => all || name !== 'steps')
      page.events.length = 0
      return said
    },
  }
}
const names = (heard: readonly (readonly [name: SoundName, ...unknown[]])[]): SoundName[] => heard.map(([name]) => name)
/** Chi va dritto da un punto a un altro, fra tanti secondi da adesso. */
const walk = (who: number, from: { x: number; z: number }, to: { x: number; z: number }, start: number, end: number): Segment => segment(who, { action: ACTION.walk, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end })

test('AS-111: un rumore dice quanto è vicino al centro di ciò che si guarda, da 0 a 1000, e da che parte, da −1 a sinistra a 1 a destra', async () => {
  const sale = async (view: { x: number; z: number; distance: number; turn: number }) => {
    const { run, heard, now } = await shop({ furniture: [checkout] }, view)
    heard()
    run(0.6, [{ at: now + 100, is: 'receipt', checkout: 52, total: 1300 }])
    const [one, ...others] = heard()
    assert.deepEqual([one[0], others.length], ['sale', 0])
    return one
  }
  const at = middle(9, 9), centre = await sale({ ...at, distance: 10, turn: 0 })
  // il rumore viene da un metro da terra: guardando il pavimento lì sotto è quasi in mezzo
  assert.ok(centre[1] > 750 && Math.abs(centre[2]) < 0.05, `in mezzo: ${centre}`)
  // guardando più a ovest la cassa sta a destra; girando la vista di mezzo giro sta a sinistra
  const right = await sale({ x: at.x - 2, z: at.z, distance: 10, turn: 0 }), left = await sale({ x: at.x - 2, z: at.z, distance: 10, turn: Math.PI })
  assert.ok(right[1] < centre[1] - 100 && right[2] > 0.2 && right[2] < 0.6, `a destra: ${right}`)
  assert.ok(Math.abs(right[2] + left[2]) < 0.05, `a sinistra: ${left}`)
  // fuori dallo schermo è lontano del tutto, ma un incasso si dice lo stesso: chi lo riproduce sa che è l'incasso
  assert.deepEqual((await sale({ x: at.x - 30, z: at.z, distance: 10, turn: 0 })).slice(1), [0, 1])
})

test('AS-111: passi, pezzi, colli, ante, bip e attrezzi si sentono solo guardandoli da vicino; dalla distanza normale in su restano l’incasso, la porta, l’arredo pronto', async () => {
  for (const [distance, away, wanted] of [[27, 0, true], [28, 0, false], [60, 0, false], [10, 30, false]] as const) {
    const { page, heard } = await shop({}, { x: middle(9, 9).x - away, z: middle(9, 9).z, distance, turn: 0 }), { noises } = page.painter.scene ?? assert.fail()
    heard()
    for (const name of ['steps', 'shelf', 'crate', 'coolerDoor', 'scanner', 'build'] as const) noises.hear(name, { ...middle(9, 9), floor: 0 })
    assert.equal(heard(true).length, wanted ? 6 : 0, `a ${distance} metri, ${away} più in là`)
    for (const name of ['sale', 'entranceDoor', 'ready', 'truck', 'construction', 'place', 'denied'] as const) noises.hear(name, { ...middle(9, 9), floor: 0 })
    assert.equal(heard().length, 7)
    // un altro piano non si vede
    noises.hear('shelf', { ...middle(9, 9), floor: 1 })
    assert.equal(heard().length, 0)
  }
})

test('AS-119: chi cammina fa un passo ogni volta che un piede tocca terra: due ogni metro e mezzo, a distanze uguali; in pausa nessuno', async () => {
  // dodici metri a 2,5 al secondo, davanti a chi guarda
  const from = middle(3, 9), { page, run, heard } = await shop({ people: [shown(5)], ...blockOf([walk(5, from, { x: from.x + 10, z: from.z }, 0, 4)]) }, { x: from.x + 5, z: from.z, distance: 15, turn: 0 })
  heard()
  const times: number[] = []
  for (let i = 0; i < 45; i++) { run(0.1); for (const [name] of heard(true)) if (name === 'steps') times.push(i) }
  // chi è alto 0,95 volte il modello fa passi più corti
  assert.ok(times.length >= 13 && times.length <= 16, `${times.length} passi in dieci metri`)
  const gaps = times.slice(1).map((time, i) => time - times[i])
  assert.ok(gaps.every((gap) => gap >= 2 && gap <= 4), `passi ogni ${gaps.join(', ')} decimi`)
  // è arrivato: sta fermo e non si sente più niente
  run(2)
  assert.deepEqual(heard(true), [])
  assert.equal(page.painter.scene?.play.clock.still, false)
})

test('AS-112: con 400 persone che camminano si sentono solo i passi delle due più vicine al centro, e con tanti in vista nemmeno quelli; da 16 metri in su nessuno', async () => {
  // venti file da venti, a mezzo metro l'una dall'altra, che vanno tutte dalla stessa parte: chi guarda ne ha sempre qualcuna in mezzo
  const crowd = Array.from({ length: 400 }, (_, i) => ({ who: i + 1, x: middle(9, 9).x - 10 + (i % 20) * 0.75, z: middle(9, 9).z - 5 + Math.floor(i / 20) * 0.5 }))
  // da quattro metri si vede poco pavimento: nel mezzo secondo fra una scelta e l'altra chi era in mezzo si è già spostato di un bel po'
  for (const [distance, nearest] of [[4, 200], [10, 600], [16, null], [28, null]] as const) {
    const { run, heard, page } = await shop({ people: crowd.map(({ who }) => shown(who)), ...blockOf(crowd.map(({ who, x, z }) => walk(who, { x, z }, { x: x + 12, z }, 0, 8))) }, { ...middle(9, 9), distance, turn: 0 })
    const mixer = new Mixer(lucky(3), () => 0.2), steps: number[] = []
    let played = 0, most = 0
    run(1)
    heard()
    for (let i = 0; i < 50; i++) {
      run(0.1)
      for (const ears of page.told('ears')) { mixer.ears(ears.distance, ears.customers); most = Math.max(most, ears.customers) }
      for (const [name, near, side] of heard(true)) if (name === 'steps') { steps.push(near); if (mixer.play(name, near, side, i / 10)) played++ }
    }
    if (nearest === null) { assert.equal(steps.length, 0, `a ${distance} metri`); continue }
    // due persone a 1,5 metri al secondo fanno quattro passi al secondo; quattrocento ne farebbero ottocento
    assert.ok(steps.length > 0 && steps.length <= 5 * 5, `a ${distance} metri: ${steps.length} passi in cinque secondi`)
    assert.ok(steps.every((near) => near > nearest), `a ${distance} metri si è sentito uno lontano: ${Math.min(...steps)}`)
    // da vicinissimo se ne vedono nove, e quei due passi si sentono ancora, piano; da un po' più su non si sente nessuno
    assert.equal(most >= 12, distance === 10, `si vedono ${most} clienti`)
    assert.equal(played === 0, distance === 10, `a ${distance} metri si sono sentiti ${played} passi`)
  }
})

test('AS-119: il campanello suona quando entra un cliente, non a ogni persona e non per il proprietario o per chi esce', async () => {
  // l'ingresso è fra le colonne 11 e 12, sopra la riga 12
  const out = middle(11, 14), inside = middle(11, 9), { run, heard } = await shop({ people: [shown(1, 'owner'), shown(2), shown(3), shown(4), shown(5), shown(6)], ...blockOf([
    walk(1, out, inside, 0, 2), walk(2, out, inside, 3, 5), walk(3, out, inside, 4, 6), walk(4, out, inside, 22, 24), walk(6, out, inside, 25, 27), walk(5, inside, out, 30, 32),
  ]) })
  heard()
  const rings: number[] = []
  for (let i = 1; i <= 340; i++) { run(0.1); if (heard().some(([name]) => name === 'entranceDoor')) rings.push(i / 10) }
  // fra una volta e l'altra passano almeno venti secondi veri: chi entra prima non la fa suonare
  assert.equal(rings.length, 2, `ha suonato a ${rings.join(', ')} secondi`)
  assert.ok(rings[0] > 4 && rings[0] < 4.6 && rings[1] > 26 && rings[1] < 26.6, `ha suonato a ${rings.join(', ')} secondi`)
})

test('AS-119: si sentono l’incasso, l’arredo pronto, un muro che cambia, l’apertura e la chiusura; dipingere, aspettare la consegna e finire di servire no', async () => {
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
  assert.deepEqual(after({ is: 'structure', structure: window }), ['construction'])
  assert.deepEqual(after({ is: 'structure', structure: gone }), ['construction'])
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

test('AS-111: apertura e chiusura riguardano tutto il negozio, e si sentono in mezzo da ovunque si guardi', async () => {
  const { run, heard, now } = await shop({}, { ...middle(1, 1), distance: 60, turn: 1 })
  heard()
  run(0.6, [{ at: now + 100, is: 'shop', state: 'closed' }])
  assert.deepEqual(heard(), [['shopClose', 1000, 0]])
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
  const placed = heard()
  assert.deepEqual(names(placed), ['place'])
  assert.ok(placed[0][2] < 0, `lo scaffale sta a sinistra di ciò che si guarda: ${placed}`)
  // le regole dicono di no a ciò che qui sembrava buono
  click(5, 9)
  heard()
  page.world.answer({ ok: false, why: { code: 'impossible' } })
  assert.deepEqual(names(heard()), ['denied'])
  // una risposta che non era per la sagoma non si sente
  page.world.answer({ ok: false, why: { code: 'impossible' } })
  assert.deepEqual(heard(), [])
})

test('AS-119: di un pezzo di muro si sente il cantiere quando cambia, non la posa dell’arredo', async () => {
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
  assert.deepEqual(names(heard()), ['construction'])
})

test('AS-119: il camion si sente quando si ferma allo scarico e quando riparte, non mentre viaggia', async () => {
  const stop = { x: 70, z: 75.5 }, turn = { x: 70, z: 88 }, drive = (from: typeof stop, to: typeof stop, start: number, end: number): Segment => segment(TRUCK, { action: ACTION.drive, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end })
  const { run, heard } = await shop({ ...blockOf([drive({ x: 140, z: 88 }, turn, 0, 3), drive(turn, stop, 3, 5), segment(TRUCK, { fromX: 70, fromZ: 75.5, toX: 70, toZ: 75.5, start: 5, end: 9 }), drive(stop, turn, 9, 11), drive(turn, { x: -20, z: 88 }, 11, 14)]) }, { ...stop, distance: 12, turn: 0 })
  heard()
  const when: number[] = []
  for (let i = 1; i <= 140; i++) { run(0.1); for (const [name] of heard()) if (name === 'truck') when.push(i / 10) }
  assert.equal(when.length, 2, `si è sentito a ${when.join(', ')} secondi`)
  assert.ok(when[0] >= 5 && when[0] < 5.6 && when[1] >= 9 && when[1] < 9.6, `si è sentito a ${when.join(', ')} secondi`)
})

test('AS-111, AS-112: due volte al secondo si dice da che distanza si guarda e quanti clienti si vedono, anche in pausa; il proprietario e chi è fuori dallo schermo non contano', async () => {
  const still = (who: number, col: number, row: number): Segment => { const { x, z } = middle(col, row); return segment(who, { fromX: x, fromZ: z, toX: x, toZ: z }) }
  const page = openPage()
  await page.open(snapshot({ paused: true, people: [shown(1, 'owner'), shown(2), shown(3), shown(4)], ...blockOf([still(1, 9, 8), still(2, 8, 9), still(3, 10, 9), still(4, 40, 9)]) }))
  page.painter.camera.place({ ...middle(9, 9), distance: 10, turn: 0 })
  page.frames(40)
  page.events.length = 0
  page.frames(180)
  const ears = page.told('ears')
  assert.equal(ears.length, 6)
  assert.deepEqual(ears[5], { is: 'ears', distance: 10, customers: 2 })
})

test('AS-119, CL-86: alla cassa si sente un bip a ogni tocco della mano sul lettore, ogni 1,2 secondi, e non uno a pezzo', async () => {
  const rules = new RealShop('first-line', [[0.5, { do: 'owner.work', work: { kind: 'serve', station: 54 } }]]), shop = await runningShop(0, rules)
  shop.run(40)
  const bips = shop.heard.filter(({ name }) => name === 'scanner').map(({ time }) => time), gaps = bips.slice(1).map((time, i) => time - bips[i])
  assert.ok(bips.length >= 4, `${bips.length} bip`)
  assert.ok(gaps.every((gap) => gap > 1.15), `bip a distanza di ${gaps.map((gap) => gap.toFixed(2)).join(', ')} secondi`)
  assert.ok(gaps.some((gap) => gap < 1.25), 'chi ha tanti pezzi ne fa sentire più d’uno, uno ogni 1,2 secondi')
})

test('AS-119: un tocco per ogni pezzo che un cliente toglie dal ripiano, e la guarnizione una volta sola per ogni anta che si apre', async () => {
  const shop = await runningShop(0, new RealShop('first-fridge', [[0.1, { do: 'shop.open' }]]))
  let taken = 0, opened = 0
  const before = new Map<string, number>(), much = new Map<number, number>()
  const furniture = shop.furniture, open = furniture.open.bind(furniture)
  furniture.open = (slot, part, now) => { const key = slot * 10 + part; if (!much.get(key) && now) opened++; much.set(key, now); open(slot, part, now) }
  shop.run(110, () => {
    for (const { slot, now } of shop.play.shop.furniture.values()) now.shelves.forEach((_, i) => {
      const key = `${slot}:${i}`, seen = shop.seen(slot, i + 1)
      if (seen < (before.get(key) ?? seen)) taken += (before.get(key) ?? 0) - seen
      before.set(key, seen)
    })
  })
  const heard = (name: SoundName): number => shop.heard.filter((one) => one.name === name).length
  assert.ok(taken >= 2 && opened >= 1, `${taken} pezzi e ${opened} ante`)
  assert.deepEqual([heard('shelf'), heard('coolerDoor')], [taken, opened])
})

test('AS-119: montando si sente la chiave due volte ogni 1,6 secondi', async () => {
  const building = await runningShop(0, new RealShop('first-furniture', []))
  building.run(1)
  const parcel = [...building.play.shop.furniture.values()].find(({ now }) => now.state === 'parcel') ?? assert.fail('non c’è un pacco da montare')
  assert.ok(building.rules.apply({ do: 'owner.work', work: { kind: 'build', furniture: parcel.now.id } }).ok)
  building.run(12)
  const strikes = building.heard.filter(({ name }) => name === 'build').map(({ time }) => time)
  assert.ok(strikes.length >= 6, `${strikes.length} colpi`)
  strikes.slice(1).forEach((time, i) => { assert.ok(Math.abs(time - strikes[i] - 0.8) < 0.03, `fra due colpi passano ${(time - strikes[i]).toFixed(2)} secondi`) })
})

test('AS-119: un collo si sente quando le mani lo prendono, quando lo posano e quando lo si appoggia a terra per rifornire: una volta ogni volta', async () => {
  const crates = async (work: Extract<Command, { do: 'owner.work' }>['work']): Promise<number[]> => {
    const shop = await runningShop(0, new RealShop('first-delivery', [[0.1, { do: 'owner.work', work }]])), start = shop.play.clock.time
    shop.run(25)
    return shop.heard.filter(({ name }) => name === 'crate').map(({ time }) => time - start)
  }
  // dallo scarico agli scaffali del magazzino: tre colli presi e tre posati, a tre secondi uno dall'altro
  const stored = await crates({ kind: 'store' })
  assert.equal(stored.length, 6, stored.join())
  assert.ok(stored.slice(1).every((time, i) => time - stored[i] > 2), stored.join())
  // per rifornire uno solo: preso allo scarico, appoggiato a terra davanti allo scaffale, e lì finisce
  const restocked = await crates({ kind: 'restock', furniture: 58, shelves: [1] })
  assert.equal(restocked.length, 2, restocked.join())
  assert.ok(restocked[1] - restocked[0] > 5, restocked.join())
})
