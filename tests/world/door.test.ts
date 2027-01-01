import assert from 'node:assert/strict'
import test from 'node:test'
import { COLUMNS, cellNumber, lot, type Edge } from '@/shared/basics'
import type { Change } from '@/shared/frame'
import { ACTION } from '@/shared/frame'
import type { Held } from '@/shared/world'
import { snapshot as rulesSnapshot } from '../../src/rules'
import { checkPlacement } from '../../src/rules/placement'
import { planOf } from '../../src/rules/plan/plan'
import { Camera } from '../../src/world/camera'
import { cellAt } from '../../src/world/grid'
import { circleAt } from '../../src/world/stage'
import { newShop } from '../rules/shop'
import { openPage } from './page'
import { blockOf, frame, furniture, segment, snapshot, startStructure } from './shop'

const FRIDGE: Held = { model: 'fridge-double-door' }
/** Il centro di una casella del lotto, in metri. */
const middle = (col: number, row: number): [x: number, z: number] => [48 + col - 0.5, 66 + row - 0.5]
const at = (col: number, row: number): [x: number, y: number, z: number] => [middle(col, row)[0], 0, middle(col, row)[1]]
const shelf = (id = 7) => ({ slot: id, now: furniture(id, 'wall-shelf-small', 1, [5, 5, 2]), icon: null })

/** Una pagina con il negozio aperto e fermo: in pausa cambia solo ciò che fa chi gioca. */
async function shop(more: Parameters<typeof snapshot>[0] = {}) {
  const page = openPage()
  await page.open(snapshot({ paused: true, ...more }))
  page.frames(3)
  return page
}

// ------------------------------------------------------------ aprire e chiudere
test('TECNICA, 7: un negozio chiuso mentre si scarica non si prepara e non si disegna', async () => {
  const page = openPage(), models = Promise.withResolvers<void>()
  page.painter.models = models.promise
  const opening = page.open(snapshot())
  page.world.close()
  const told = page.events.length
  models.resolve()
  await opening
  page.frames(2)
  assert.deepEqual([page.painter.scene, page.painter.drawn, page.events.length - told, page.awake], [null, 0, 0, []])
})

test('TECNICA, 7: se la rete manca mentre si scarica, riprovando si apre la stessa partita', async () => {
  const page = openPage()
  page.painter.models = Promise.reject(new Error('rete caduta'))
  await assert.rejects(page.open(snapshot()), /rete caduta/)
  assert.equal(page.painter.scene, null)
  page.painter.models = Promise.resolve()
  await page.open(snapshot())
  page.frames(2)
  assert.ok(page.painter.scene && page.painter.drawn)
})

test('SC-25: «Preparo il negozio» si legge prima che la preparazione tenga ferma la pagina', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  /** Una partita che si sta aprendo: i fotogrammi li fa passare la prova. */
  function opening() {
    const page = openPage(), said = (): string[] => page.told('loading').map(({ doing, done }) => `${doing} ${done}`)
    let built = 0
    page.painter.build = (scene) => { page.painter.scene = scene; built++ }
    page.world.open(snapshot(), null).catch(assert.fail)
    const turns = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve() }
    const pass = async (frames: number, milliseconds: number): Promise<[last: string, built: number]> => {
      await turns()
      page.frames(frames)
      context.mock.timers.tick(milliseconds)
      await turns()
      return [said().at(-1) ?? '', built]
    }
    return { page, pass }
  }
  // nel primo fotogramma la pagina cambia la frase, nel secondo la si vede
  const seen = opening()
  assert.deepEqual([await seen.pass(0, 0), await seen.pass(1, 1), await seen.pass(1, 1)], [['prepare 0', 0], ['prepare 0', 0], ['prepare 1000', 1]])
  // il negozio si vede già: quando le regole lo rimandano intero non si aspetta
  seen.page.world.open(snapshot(), null).catch(assert.fail)
  assert.deepEqual(await seen.pass(0, 0), ['prepare 1000', 2])
  // a pagina nascosta i fotogrammi non arrivano, e si prepara lo stesso
  const hidden = opening()
  assert.deepEqual([await hidden.pass(0, 199), await hidden.pass(0, 1)], [['prepare 0', 0], ['prepare 1000', 1]])
  // chiuso proprio in quel momento, non si prepara più
  const closed = opening()
  await closed.pass(1, 0)
  closed.page.world.close()
  assert.deepEqual(await closed.pass(1, 500), ['prepare 0', 0])
})

test('negozio-3d, 7.2: se il browser si blocca per cinque secondi, il fotogramma dopo vale al massimo un decimo di secondo', async () => {
  const page = await shop(), left = (): number => page.painter.scene?.mark?.left ?? 0
  page.pointAt(...middle(6, 6))
  page.rightClick()
  page.frames(1)
  const before = left()
  page.freeze(5)
  page.frames(1)
  assert.ok(Math.abs(before - left() - 0.1) < 1e-9, `il segno è durato ${before - left()} secondi di meno`)
})

// ------------------------------------------------------------ i messaggi
test('formati, 11: il blocco dei tratti torna subito alle regole, sempre', async () => {
  const page = openPage(), before = blockOf([])
  page.world.frame({ ...frame(2, 480_100), ...before })
  assert.deepEqual(page.told('spare'), [{ is: 'spare', segments: before.segments }], 'anche prima che la partita sia aperta')
  await page.open(snapshot())
  const block = blockOf([])
  page.world.frame({ ...frame(2, 480_100), ...block })
  assert.equal(page.told('spare')[1].segments, block.segments)
})

test('formati, 5: se manca un messaggio si chiede lo stato completo, una volta sola, e la vista resta dov’è', async () => {
  const page = await shop()
  page.world.steer({ right: 1, ahead: 0, turn: 0, closer: 0 })
  page.frames(30)
  page.world.steer({ right: 0, ahead: 0, turn: 0, closer: 0 })
  page.frames(200)
  page.world.frame(frame(2, 480_100))
  assert.equal(page.told('resync').length, 0)
  page.world.frame(frame(4, 480_300))
  page.world.frame(frame(5, 480_400))
  page.frames(5)
  assert.equal(page.told('resync').length, 1)
  const before = page.painter.camera.saved()
  await page.open(snapshot({ step: 9, now: 480_800, paused: true }))
  assert.deepEqual(page.painter.camera.saved(), before)
  page.world.frame(frame(10, 480_900))
  page.world.frame(frame(12, 481_100))
  assert.equal(page.told('resync').length, 2, 'dopo uno stato nuovo si ricomincia a contare')
})

test('PA-46: a gioco fermo si ridisegna solo quando cambia qualcosa', async () => {
  const page = await shop()
  page.frames(60)
  const before = page.painter.drawn
  page.frames(60)
  assert.equal(page.painter.drawn, before)
  page.world.select({ furniture: 1 })
  page.frames(10)
  assert.equal(page.painter.drawn, before + 1)
})

test('PA-46: in pausa la gente resta dov’è anche se il negozio si ridisegna, per esempio passando sopra un arredo', async () => {
  const page = await shop({
    paused: false, people: [{ who: 1, person: { id: 101, kind: 'customer', look: 1, wardrobe: 1, companions: 0 }, holds: null, face: 'calm', hurry: false }],
    ...blockOf([segment(1, { action: ACTION.walk, fromX: 55, fromZ: 70, toX: 60, toZ: 70, start: 0, end: 2 })]),
  })
  // le regole arrivano a un secondo e si fermano; la vista ci arriva un attimo dopo, con la persona ancora un po' indietro
  page.world.frame(frame(2, 481_000, [], [], { paused: true }))
  page.frames(90)
  const motion = page.painter.scene?.play.motion ?? assert.fail(), body = (): number[] => [motion.x[0], motion.z[0], motion.yaw[0], motion.step[0]]
  const before = body(), { drawn, lived } = page.painter
  assert.ok(before[0] > 56 && before[0] < 57.5 && lived > 0.5, `è a ${before[0]}, dopo ${lived} secondi`)
  for (let i = 0; i < 30; i++) { page.world.select({ cell: lot(2 + (i % 4), 3) }); page.frames(1) }
  assert.equal(page.painter.drawn, drawn + 30)
  assert.deepEqual([body(), page.painter.lived], [before, lived])
})

test('SC-38: in pausa il cerchio e le sagome che spariscono da sole si cancellano davvero, senza aspettare che si muova il mouse', async () => {
  const page = await shop()
  page.pointAt(...middle(9, 4))
  page.rightClick()
  page.frames(10)
  assert.deepEqual(page.painter.seen, { mark: true, ghosts: 0 })
  page.frames(60)
  assert.deepEqual(page.painter.seen, { mark: false, ghosts: 0 }, 'il cerchio del clic destro resta per terra')
  // una sagoma con il sì delle regole, ma la cosa vera non arriva: dopo tre secondi non serve più
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.click()
  page.world.answer({ ok: true, made: 50 })
  page.world.hold(null)
  page.leave()
  page.frames(170)
  assert.equal(page.painter.seen.ghosts, 1)
  page.frames(20)
  assert.equal(page.painter.seen.ghosts, 0, 'la sagoma resta per sempre')
})

// ------------------------------------------------------------ comprare
test('CO-42: un doppio clic compra una volta sola', async () => {
  const page = await shop()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  page.click(); page.click()
  assert.equal(page.told('place').length, 1)
  assert.deepEqual(page.told('place')[0].at, { ...lot(5, 5), facing: 2 })
  assert.equal(page.told('place')[0].again, false)
  // dopo la risposta la mano è ancora piena, perché la svuota solo la pagina: un clic altrove compra di nuovo
  page.world.answer({ ok: true, made: 50 })
  page.pointAt(...middle(8, 8))
  page.frames(1)
  page.click({ shiftKey: true })
  assert.equal(page.told('place').length, 2)
  assert.equal(page.told('place')[1].again, true)
})

test('CO-42: il secondo colpo di un doppio clic su «Compra» non compra: la sagoma non si è ancora vista. Dopo mezzo secondo sì', async () => {
  for (const between of [0.06, 0.15, 0.3, 0.49]) {
    const page = await shop()
    page.overTablet(...middle(5, 5))
    page.world.hold(FRIDGE)
    page.frames(1)
    page.freeze(between - 1 / 60)
    page.click()
    page.frames(1)
    assert.equal(page.told('place').length, 0, `comprato dopo ${between} secondi`)
    // non fa proprio niente: la sagoma resta verde e in mano, e un clic voluto poi compra
    assert.equal(page.told('held').at(-1)?.why, null)
    page.freeze(0.5 - between)
    page.click()
    assert.deepEqual(page.told('place').map(({ at: place }) => place), [{ ...lot(5, 5), facing: 2 }], `la mano è ferma da mezzo secondo, dopo un clic a ${between}`)
  }
})

test('CO-42: conta quando si preme, non quando si lascia', async () => {
  const page = await shop()
  page.overTablet(...middle(5, 5))
  page.world.hold(FRIDGE)
  page.freeze(0.4)
  page.down()
  page.freeze(0.3)
  page.up()
  assert.equal(page.told('place').length, 0)
})

test('CO-42: una mano che trema di sei punti non compra; chi porta la sagoma dieci punti più in là compra subito', async () => {
  const page = await shop()
  page.overTablet(...middle(5, 5))
  page.world.hold(FRIDGE)
  for (const way of [6, -6, -6, 6, 6]) page.move(way, 0)
  page.click()
  assert.equal(page.told('place').length, 0, 'in tutto si è mossa di trenta punti, ma non è mai andata lontano')
  page.move(3, 0)
  page.click()
  assert.equal(page.told('place').length, 0, 'nove punti')
  page.move(1, 0)
  page.click()
  assert.equal(page.told('place').length, 1)
})

test('CO-42: con Maiusc si aspetta solo per il primo: poi la sagoma si vede già', async () => {
  const page = await shop()
  page.overTablet(...middle(5, 5))
  page.world.hold(FRIDGE)
  page.click({ shiftKey: true })
  assert.equal(page.told('place').length, 0)
  page.freeze(0.5)
  page.click({ shiftKey: true })
  page.world.answer({ ok: true, made: 50 })
  page.click({ shiftKey: true })
  assert.equal(page.told('place').length, 2)
  // una cosa nuova in mano, invece, è di nuovo da vedere
  page.world.hold({ model: 'wall-shelf-small' })
  page.click()
  assert.equal(page.told('place').length, 2)
})

test('CO-42: due clic rapidi in due posti diversi, prima della risposta, comprano una volta sola', async () => {
  const page = await shop()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.click()
  const told = page.told('held').length
  page.pointAt(...middle(9, 9))
  page.frames(2)
  page.click()
  assert.equal(page.told('place').length, 1)
  assert.equal(page.told('held').length, told, 'mentre si aspetta la sagoma resta dove si è cliccato')
})

test('SC-41: il motivo va scritto accanto alla sagoma, alla sua destra, nei punti della pagina', async () => {
  const page = await shop(), { camera } = page.painter
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  // il frigo sta sulle caselle 5 e 6 della riga 5: visto da sud, l'angolo più a destra è quello di sud-est
  const [held] = page.told('held'), corner = camera.toScreen(48 + 6, 0, 66 + 5)
  assert.deepEqual([held.x, held.y].map(Math.round), [corner.x + 40, corner.y + 30].map(Math.round))
  // con un pezzo di muro è il capo più a destra
  page.world.hold({ piece: 'structure-door' })
  page.pointAt(48 + 7.5, 66 + 11)
  page.frames(1)
  const wall = page.told('held').at(-1), end = camera.toScreen(48 + 9, 0, 66 + 11)
  assert.deepEqual(wall && [wall.x, wall.y].map(Math.round), [end.x + 40, end.y + 30].map(Math.round))
})

test('formati, 11: dopo un sì la sagoma resta finché non arriva la cosa vera', async () => {
  const page = await shop(), ghosts = (): number => page.painter.scene?.hand.accepted.length ?? -1
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.click()
  page.world.answer({ ok: true, made: 50 })
  page.world.hold(null)
  page.frames(3)
  assert.equal(ghosts(), 1)
  const now = furniture(50, 'fridge-double-door', 1, [5, 5, 2], { state: 'ghost' })
  page.world.frame(frame(2, 480_000, [], [{ at: 480_000, is: 'furniture', slot: 1, now }], { paused: true }))
  page.frames(2)
  assert.equal(ghosts(), 0)
})

test('CO-42, SC-41: dopo un no la sagoma resta in mano, con il motivo delle regole, finché non cambia posto', async () => {
  const page = await shop(), last = () => page.told('held')[page.told('held').length - 1]
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  assert.equal(last().why, null)
  page.click()
  page.world.answer({ ok: false, why: { code: 'place.wallBetween' } })
  page.frames(2)
  assert.deepEqual(last().why, { code: 'place.wallBetween' })
  page.click()
  assert.equal(page.told('place').length, 1, 'su una sagoma rossa il clic non compra')
  page.pointAt(...middle(6, 5))
  page.frames(1)
  assert.equal(last().why, null)
})

test('CO-40: con il mouse fermo la sagoma segue la vista, e si compra solo dove la si vede', async () => {
  const page = await shop(), { world, painter: { camera } } = page, still = { right: 0, ahead: 0, turn: 0, closer: 0 }
  const mouse = camera.toScreen(...at(9, 6)), shown = () => page.told('held').at(-1)?.at
  const under = () => { const ground = camera.ground(mouse.x, mouse.y); return ground && { ...cellAt(ground.x, ground.z, 0), facing: 2 } }
  world.hold(FRIDGE)
  page.pointAt(...middle(9, 6))
  page.frames(1)
  const start = shown()
  // i tasti WASD, Q ed E, + e −, poi 0; il gioco è in pausa, quindi si muove solo la vista
  const moves: readonly (() => void)[] = [() => world.steer({ ...still, right: 1 }), () => world.steer({ ...still, ahead: 1 }), () => world.steer({ ...still, turn: 1 }), () => world.steer({ ...still, closer: 1 }), () => world.flyTo('all')]
  for (const move of moves) {
    const before = shown()
    move()
    page.frames(40, () => assert.deepEqual(shown(), under()))
    world.steer(still)
    page.frames(90)
    assert.deepEqual(shown(), under())
    assert.notDeepEqual(shown(), before, 'la vista non si è mossa abbastanza')
  }
  // 0 rimette la prima inquadratura (SC-165), e con lei la sagoma dov'era
  assert.deepEqual(shown(), start)
  page.click()
  assert.deepEqual(page.told('place').map(({ at: place }) => place), [shown()])
})

test('CO-40, CO-41: se la vista porta la sagoma sopra un altro arredo diventa rossa, anche con il mouse fermo; e così se cambia la finestra', async () => {
  // lo scaffale che c'è già sta subito a est della sagoma
  const page = await shop({ furniture: [shelf()] }), last = () => page.told('held').at(-1), reds: (string | undefined)[] = []
  page.world.hold({ model: 'wall-shelf-small' })
  page.pointAt(...middle(4, 5))
  page.frames(1)
  assert.deepEqual([last()?.at, last()?.why], [{ ...lot(4, 5), facing: 2 }, null])
  page.world.steer({ right: 1, ahead: 0, turn: 0, closer: 0 })
  page.frames(60, () => { if (last()?.at?.col === lot(5, 5).col) reds.push(last()?.why?.code) })
  page.world.steer({ right: 0, ahead: 0, turn: 0, closer: 0 })
  page.frames(90)
  assert.deepEqual([...new Set(reds)], ['place.taken'])
  const before = last()
  assert.ok(before && before.at!.col > lot(5, 5).col)
  // in mezzo alla finestra c'è sempre lo stesso punto: più piccola la finestra, più a est e più a sud ciò che sta sotto il mouse
  page.resize(600, 400)
  page.frames(2)
  assert.ok(last()!.at!.col > before.at!.col)
})

test('PA-46: portando via il mouse la sagoma sparisce subito, e poi non si ridisegna più niente', async () => {
  const page = await shop()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(5)
  const before = page.painter.drawn
  page.leave()
  page.frames(20)
  assert.equal(page.told('held').at(-1)?.at, null)
  assert.equal(page.painter.drawn, before + 1)
})

test('CO-54: una sagoma rossa non si compra, e il motivo arriva una volta sola', async () => {
  const page = await shop({ furniture: [shelf()] })
  page.world.hold(FRIDGE)
  page.pointAt(...middle(4, 5))
  page.frames(5)
  page.click()
  assert.deepEqual(page.told('held').map(({ why }) => why), [{ code: 'place.taken', by: { id: 7, model: 'wall-shelf-small', number: 1 } }])
  assert.equal(page.told('place').length, 0)
})

test('CO-54, CO-51: il motivo è quello delle regole, e cambia con la pianta e con i soldi anche se il mouse sta fermo', async () => {
  const page = await shop(), last = () => page.told('held')[page.told('held').length - 1].why
  let step = 1
  const tell = (...changes: Change[]): void => { page.world.frame(frame(++step, 480_000, [], changes, { paused: true })); page.frames(2) }
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  assert.equal(last(), null)
  // un altro arredo arriva proprio lì, poi se ne va
  tell({ at: 480_000, is: 'furniture', slot: 3, now: furniture(9, 'wall-shelf-large', 4, [6, 5, 2]) })
  assert.deepEqual(last(), { code: 'place.taken', by: { id: 9, model: 'wall-shelf-large', number: 4 } })
  tell({ at: 480_000, is: 'furniture', slot: 3, now: null })
  assert.equal(last(), null)
  // il frigo da due ante costa 1.250 euro
  tell({ at: 480_000, is: 'balance', now: 100_000 })
  assert.deepEqual(last(), { code: 'money.short', missing: 25_000 })
  tell({ at: 480_000, is: 'balance', now: 125_000 })
  assert.equal(last(), null)
  // davanti all'ingresso chiude la via dei clienti: questo il controllo di prima non lo vedeva
  page.pointAt(...middle(11, 11))
  page.frames(1)
  assert.equal(last()?.code, 'place.doorBlocked')
  // dopo uno stato completo si guarda la pianta nuova
  await page.open(snapshot({ step: 40, paused: true, furniture: [shelf()] }))
  page.pointAt(...middle(5, 5))
  page.frames(2)
  assert.equal(last()?.code, 'place.taken')
})

test('CO-128: di un pezzo di muro si legge che cosa copre, quanto torna e quanto resta; il muro pieno non rende niente', async () => {
  const structure = startStructure(), seen = structure.edges.map((one) => (one.edge.col === 54 && one.edge.row === 78 ? { ...one, piece: 'structure-window', back: 12_000 } : one))
  const page = await shop({ structure: { ...structure, edges: seen }, balance: 40_000 }), last = () => page.told('held')[page.told('held').length - 1]
  const over = (piece: string, x: number): ReturnType<typeof last> => { page.world.hold({ piece }); page.pointAt(x, 77); page.frames(1); return last() }
  // un muro con finestra costa 80 euro
  let held = over('structure-wall-with-window', 51.5)
  assert.deepEqual([held.why, held.replaces, held.after], [null, { pieces: ['structure-wall'], back: 0 }, 32_000])
  // una porta, larga due, costa 400 euro e copre un muro e la vetrata da 150: la vetrata viene prima, e torna ciò che rende
  held = over('structure-door', 52.5)
  assert.deepEqual([held.why, held.replaces, held.after], [null, { pieces: ['structure-window', 'structure-wall'], back: 12_000 }, 12_000])
  // dove c'è già lo stesso pezzo non si fa niente
  assert.deepEqual(over('structure-window', 53.5).why, { code: 'wall.same', piece: 'structure-window' })
})

test('CO-32, CO-80: l’unico ingresso non si copre, e un pezzo di muro non sta in mezzo a una stanza', async () => {
  const page = await shop(), last = () => page.told('held')[page.told('held').length - 1]
  page.world.hold({ piece: 'structure-window' })
  page.pointAt(58.5, 77)
  page.frames(1)
  assert.deepEqual(last().why, { code: 'wall.lastEntrance' })
  page.pointAt(54.5, 71)
  page.frames(1)
  assert.deepEqual([last().why, last().replaces], [{ code: 'wall.needsOuter' }, undefined])
})

test('CO-54: la sagoma risponde sempre come il comando: trecento posti a caso in un negozio vero', async () => {
  const state = newShop(), page = openPage(), plan = planOf(state), found = new Map<string, number>()
  await page.open({ step: 1, pace: 1, ...rulesSnapshot(state) })
  // una sequenza fissa di numeri, sempre la stessa
  let seed = 7
  const pick = (from: number, to: number): number => { seed = (seed * 48_271) % 2_147_483_647; return from + (seed % (to - from + 1)) }
  const models = ['wall-shelf-small', 'fridge-double-door', 'checkout-compact', 'storage-rack-small', 'parking-space']
  for (let i = 0; i < 300; i++) {
    const model = models[pick(0, models.length - 1)], col = pick(1, 24), row = pick(1, 18)
    page.world.hold({ model })
    page.pointAt(...middle(col, row))
    for (let turns = pick(0, 3); turns > 0; turns--) page.world.turn()
    page.frames(1)
    const { at, why } = page.told('held')[page.told('held').length - 1]
    assert.ok(at && 'facing' in at)
    assert.deepEqual(why, checkPlacement(plan, { model }, at, state.money.balance), `${model} in (${col}, ${row}), verso ${at.facing}`)
    found.set(why?.code ?? 'sì', (found.get(why?.code ?? 'sì') ?? 0) + 1)
  }
  assert.ok((found.get('sì') ?? 0) > 20 && found.size > 5, JSON.stringify([...found]))
})

test('CO-04: con R la casella sotto il puntatore resta la stessa, e la cosa gira di un quarto in senso orario', async () => {
  const page = await shop()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  for (let i = 0; i < 4; i++) { page.world.turn(); page.frames(1) }
  assert.deepEqual(page.told('held').map(({ at }) => at && 'facing' in at && [at.col, at.row, at.facing]),
    [[53, 71, 2], [53, 71, 3], [53, 71, 0], [53, 71, 1], [53, 71, 2]])
})

/** Il muro a nord o a ovest di una casella del lotto, visto da una delle sue parti: 1 da quella casella, 0 da quella di là. */
const wall = (col: number, row: number, side: 'north' | 'west', from: 0 | 1) => ({ edge: { ...lot(col, row), side }, side: from })
/** Dove va la sagoma puntando un muro dopo l'altro, e se lì va bene. La casella è contata dal lotto. */
async function leaning(what: Held, walls: readonly ReturnType<typeof wall>[], each?: (page: Awaited<ReturnType<typeof shop>>, i: number) => void, structure = startStructure()) {
  const page = await shop({ balance: 9_000_000, structure })
  page.world.hold(what)
  return walls.map((seen, i) => {
    each?.(page, i)
    page.painter.wall = seen
    // il pavimento dietro il muro non conta: qui è fuori dal terreno
    page.pointAt(48 + 0.5, 66 + 0.5 + i * 0.01)
    page.frames(1)
    const { at, why } = page.told('held')[page.told('held').length - 1]
    return at && 'facing' in at ? [at.col - 48, at.row - 66, at.facing, why?.code ?? null] : null
  })
}

test('CO-40: puntando un muro lo scaffale va nella casella lì davanti e gli dà le spalle, in ogni verso', async () => {
  // la sala va dalla colonna 2 alla 13 e dalla riga 2 alla 11; dalla 14 comincia il magazzino
  assert.deepEqual(await leaning({ model: 'wall-shelf-small' }, [wall(5, 2, 'north', 1), wall(2, 5, 'west', 1), wall(14, 6, 'west', 0)]), [[5, 2, 2, null], [2, 5, 1, null], [13, 6, 3, null]])
})

test('CO-40: di un muro abbassato si vede la faccia di fuori, e lo scaffale va dentro lo stesso; uno da magazzino va in magazzino', async () => {
  assert.deepEqual(await leaning({ model: 'wall-shelf-small' }, [wall(5, 12, 'north', 1), wall(2, 5, 'west', 0)]), [[5, 11, 0, null], [2, 5, 1, null]])
  assert.deepEqual(await leaning({ model: 'storage-rack-small' }, [wall(14, 6, 'west', 0), wall(14, 6, 'west', 1)]), [[14, 6, 1, null], [14, 6, 1, null]])
  // dove non va bene né di qua né di là resta dalla parte di chi guarda, con il motivo
  assert.deepEqual(await leaning({ model: 'storage-rack-small' }, [wall(5, 2, 'north', 1)]), [[5, 2, 2, 'place.wrongRoom']])
})

test('CO-40: ciò che si appende sta nella casella davanti al suo muro, girato verso la stanza', async () => {
  assert.deepEqual((await leaning({ model: 'wall-clock' }, [wall(5, 2, 'north', 1), wall(5, 12, 'north', 0), wall(14, 6, 'west', 0), wall(2, 5, 'west', 1)])).map((at) => at?.slice(0, 3)), [[5, 2, 2], [5, 11, 0], [13, 6, 3], [2, 5, 1]])
})

test('CO-40: in un angolo chi è largo due caselle si sposta quanto basta per starci; chi è profondo cresce verso la stanza', async () => {
  assert.deepEqual(await leaning({ model: 'fridge-double-door' }, [wall(12, 2, 'north', 1), wall(13, 2, 'north', 1), wall(13, 12, 'north', 1), wall(2, 11, 'west', 1)]), [[12, 2, 2, null], [12, 2, 2, null], [12, 11, 0, 'place.doorBlocked'], [2, 10, 1, null]])
  // una scaffalatura portapallet è 4 × 2, e va nel retro: il muro fra sala e retro la mette di là, dove si sposta di una casella per starci
  assert.deepEqual((await leaning({ model: 'pallet-rack' }, [wall(5, 2, 'north', 1), wall(5, 12, 'north', 0), wall(14, 4, 'west', 0), wall(12, 2, 'north', 1)])).map((at) => at?.slice(0, 3)), [[5, 2, 2], [5, 10, 0], [14, 3, 1], [10, 2, 2]])
})

test('CO-40: con la sala che arriva al confine, di là dal muro il terreno non è tuo, e lo scaffale va dentro', async () => {
  const structure = startStructure()
  for (let row = 2; row <= 11; row++) structure.rooms[0][cellNumber(lot(1, row))] = 1
  const edges = structure.edges.map((one) => (one.edge.side === 'west' && one.edge.col === lot(2, 2).col ? { ...one, edge: { ...one.edge, col: one.edge.col - 1 } } : one))
  assert.deepEqual(await leaning({ model: 'wall-shelf-small' }, [wall(1, 5, 'west', 0)], undefined, { ...structure, edges }), [[1, 5, 1, null]])
})

test('CO-40: dove non ci sta in nessun modo resta davanti al punto indicato', async () => {
  // della sala restano due colonne, la 5 e la 6: una scaffalatura portapallet ne vuole quattro
  const structure = startStructure()
  for (let row = 2; row <= 11; row++) for (let col = 2; col <= 13; col++) if (col !== 5 && col !== 6) structure.rooms[0][cellNumber(lot(col, row))] = 0
  assert.deepEqual((await leaning({ model: 'pallet-rack' }, [wall(6, 2, 'north', 1)], undefined, structure))[0]?.slice(0, 3), [6, 2, 2])
})

test('CO-04, CO-40: con R lo si gira anche contro un muro, e resta così finché il muro guarda da quella parte', async () => {
  const north = [wall(5, 2, 'north', 1), wall(6, 2, 'north', 1)], [first, second, west, again] = await leaning({ model: 'wall-shelf-small' }, [...north, wall(2, 5, 'west', 1), north[0]], (page, i) => { if (i === 1) page.world.turn() })
  assert.deepEqual([first, second, west, again].map((at) => at?.[2]), [2, 3, 1, 2])
})

test('CO-40: una cosa nuova si gira da sola anche se quella di prima era stata girata con R', async () => {
  const [, turned, other] = await leaning({ model: 'wall-shelf-small' }, [wall(2, 5, 'west', 1), wall(2, 6, 'west', 1), wall(2, 5, 'west', 1)], (page, i) => {
    if (i === 1) page.world.turn()
    if (i === 2) page.world.hold({ model: 'fridge-single-door' })
  })
  assert.deepEqual([turned?.[2], other?.[2]], [2, 1])
})

test('CO-40: chi ha due fronti, o nessuno, ci va davanti e resta girato com’era: gondola, cassa, pianta; tolto il muro si torna al pavimento', async () => {
  for (const model of ['checkout-compact', 'potted-ficus']) assert.deepEqual((await leaning({ model }, [wall(5, 2, 'north', 1), wall(2, 5, 'west', 1)])).map((at) => at?.slice(0, 3)), [[5, 2, 2], [2, 5, 2]], model)
  assert.deepEqual((await leaning({ model: 'gondola-small' }, [wall(5, 3, 'north', 1), wall(2, 5, 'west', 1)])).map((at) => at?.slice(0, 3)), [[5, 3, 2], [2, 5, 2]])
  const page = await shop()
  page.world.hold({ model: 'wall-shelf-small' })
  page.painter.wall = wall(2, 5, 'west', 1)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  page.painter.wall = null
  page.pointAt(...middle(6, 5))
  page.frames(1)
  assert.deepEqual(page.told('held').map(({ at }) => at && 'facing' in at && [at.col - 48, at.row - 66, at.facing]), [[2, 5, 1], [6, 5, 1]])
  // un posto auto sta sul piazzale: i muri non lo riguardano
  page.world.hold({ model: 'parking-space' })
  page.painter.wall = wall(2, 5, 'west', 1)
  page.pointAt(...middle(6, 5))
  page.frames(1)
  const { at } = page.told('held')[page.told('held').length - 1]
  assert.deepEqual(at && 'facing' in at && [at.col - 48, at.row - 66], [6, 5])
})

test('CO-22: la stessa cosa presa di nuovo resta girata come prima; una diversa ricomincia dal fronte verso chi gioca', async () => {
  const page = await shop(), facing = (): number | undefined => {
    const { at } = page.told('held')[page.told('held').length - 1]
    return at && 'facing' in at ? at.facing : undefined
  }
  page.world.hold(FRIDGE)
  page.world.turn()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(5, 5))
  page.frames(1)
  assert.equal(facing(), 3)
  page.world.hold({ model: 'wall-shelf-small' })
  page.frames(1)
  assert.equal(facing(), 2)
})

test('CO-65: una cosa che si sposta comincia girata com’era, e non intralcia sé stessa', async () => {
  const page = await shop({ furniture: [{ ...shelf(), now: furniture(7, 'gondola-small', 1, [5, 5, 1]) }] })
  page.world.hold({ model: 'gondola-small', moving: 7 })
  page.pointAt(...middle(5, 6))
  page.frames(1)
  const [held] = page.told('held')
  assert.deepEqual(held.at, { ...lot(5, 6), facing: 1 })
  assert.equal(held.why, null)
})

test('AS-54: i muri stanno su con un pezzo di muro o il pennello delle pareti in mano, e tornano giù dopo', async () => {
  const page = await shop(), up = () => page.painter.scene?.wallsUp
  assert.equal(up(), false)
  page.world.hold({ piece: 'structure-window' })
  assert.equal(up(), true)
  page.world.hold({ brush: 'floor', whole: false })
  assert.equal(up(), false)
  page.world.hold({ brush: 'walls', whole: false })
  assert.equal(up(), true)
  page.world.hold(null)
  assert.equal(up(), false)
  page.world.view({ floor: 0, walls: 'high', from: 'inside', grid: false })
  assert.equal(up(), true)
})

test('AS-142, SC-45: guardando che cosa si demolirebbe i muri stanno su, o il pezzo rosso si alzerebbe da un muro basso', async () => {
  const page = await shop(), up = () => page.painter.scene?.wallsUp
  page.world.preview({ spots: [{ floor: lot(5, 5) }], tint: 12 })
  assert.equal(up(), false)
  page.world.preview({ remove: { ...lot(5, 12), side: 'north' } })
  assert.equal(up(), true)
  page.world.preview(null)
  assert.equal(up(), false)
})

// ------------------------------------------------------------ il mouse
test('SC-38: un clic destro breve manda il proprietario in quella casella; uno lungo, o trascinato, no', async () => {
  const page = await shop()
  page.pointAt(...middle(9, 4))
  page.rightClick()
  assert.deepEqual(page.told('walkTo').map(({ cell }) => cell), [lot(9, 4)])
  assert.deepEqual(page.painter.scene?.mark?.cell, lot(9, 4))
  page.down(2)
  page.frames(20)
  page.up()
  const turn = page.painter.camera.saved().turn
  page.down(2); page.move(30, 0); page.up()
  assert.equal(page.told('walkTo').length, 1)
  assert.notEqual(page.painter.camera.saved().turn, turn, 'il tasto destro trascinato gira la vista')
})

test('SC-38: dove si è cliccato c’è un arredo: il cerchio si sposta dove il proprietario arriva davvero', async () => {
  const page = await shop({ furniture: [shelf()] }), cell = (): unknown => page.painter.scene?.mark?.cell
  page.pointAt(...middle(5, 5))
  page.rightClick()
  assert.deepEqual([page.told('walkTo')[0].cell, cell()], [lot(5, 5), lot(5, 5)])
  page.world.frame(frame(2, 480_000, [], [{ at: 480_000, is: 'path', cells: Uint16Array.of(cellNumber(lot(5, 8)), cellNumber(lot(5, 7)), cellNumber(lot(5, 6))) }]))
  page.frames(2)
  assert.deepEqual(cell(), lot(5, 6))
  // una strada vuota, di chi era già lì, non lo sposta; e quando è finito una strada nuova non lo fa tornare
  page.world.frame(frame(3, 480_000, [], [{ at: 480_000, is: 'path', cells: new Uint16Array() }]))
  page.frames(2)
  assert.deepEqual(cell(), lot(5, 6))
  page.frames(60)
  page.world.frame(frame(4, 480_000, [], [{ at: 480_000, is: 'path', cells: Uint16Array.of(cellNumber(lot(9, 9))) }]))
  page.frames(2)
  assert.equal(cell(), undefined)
})

test('AS-101: il cerchio dove si manda il proprietario si stringe sempre, e svanisce solo alla fine', () => {
  const shown = Array.from({ length: 10 }, (_, i) => circleAt(0.9 - i * 0.1))
  for (let i = 1; i < shown.length; i++) assert.ok(shown[i].size < shown[i - 1].size && shown[i].alpha <= shown[i - 1].alpha, `dopo ${i} decimi: ${JSON.stringify(shown[i])}`)
  // sta fra la casella intera e un punto, e per la prima metà si vede tutto
  assert.ok(shown[0].size > 1 && shown[9].size < 0.5 && shown[4].alpha === 1 && shown[9].alpha < 0.01, JSON.stringify(shown))
})

test('AS-50: la prima inquadratura prende tutto il negozio, muri compresi, dall’alto in diagonale con l’ingresso verso chi gioca e una prospettiva leggera', async () => {
  for (const [width, height] of [[1200, 800], [1920, 1080], [2560, 1080], [1024, 768]]) {
    const page = openPage(new Camera()), { camera } = page.painter
    page.resize(width, height)
    await page.open(snapshot({ paused: true }))
    page.frames(120)
    const { minX, maxX, minZ, maxZ } = { minX: 49, maxX: 68, minZ: 67, maxZ: 77 }, names = `${width} × ${height}`
    const seen: number[] = []
    for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) {
      // i muri in fondo sono interi, quelli davanti tagliati a 90 centimetri (AS-54)
      const foot = camera.toScreen(x, 0, z), top = camera.toScreen(x, z === minZ ? 3.2 : 0.9, z)
      for (const at of [foot, top]) { assert.ok(at.x > 0 && at.x < width && at.y > 0 && at.y < height, `${names}: l’angolo ${x}, ${z} sta a ${at.x.toFixed(0)}, ${at.y.toFixed(0)}`); seen.push(at.x / width, at.y / height) }
    }
    // riempie lo schermo in un verso o nell'altro: non è un puntino in mezzo a un prato
    const spread = (axis: number): number => { const all = seen.filter((_, i) => i % 2 === axis); return Math.max(...all) - Math.min(...all) }
    assert.ok(Math.max(spread(0), spread(1)) > 0.65, `${names}: riempie ${spread(0).toFixed(2)} e ${spread(1).toFixed(2)}`)
    const door = camera.toScreen(59, 0, 77), middle = camera.toScreen(58.5, 0, 72)
    assert.ok(door.y > middle.y + height * 0.1 && camera.saved().turn === 0, `${names}: l’ingresso sta a ${door.y.toFixed(0)}, il mezzo del negozio a ${middle.y.toFixed(0)}`)
    // la prospettiva è leggera: un metro davanti all'ingresso è lungo poco più di uno in fondo
    const metre = (z: number): number => camera.toScreen(59, 0, z).x - camera.toScreen(58, 0, z).x, deep = metre(maxZ) / metre(minZ)
    assert.ok(deep > 1.05 && deep < 1.35, `${names}: davanti le cose sono ${deep.toFixed(2)} volte più grandi che in fondo`)
    // la diagonale: né dritto in giù né di fronte
    const eye = camera.eye(), slope = Math.atan2(eye.y, Math.hypot(eye.x - camera.view.x, eye.z - camera.view.z)) * 57.3
    assert.ok(slope > 40 && slope < 60, `${names}: si guarda da ${slope.toFixed(0)} gradi`)
  }
})

test('AS-50: non si scende mai a camminare nel negozio: avvicinandosi più che si può, l’occhio resta sopra le teste', async () => {
  const page = openPage(new Camera()), { camera } = page.painter
  await page.open(snapshot({ paused: true }))
  page.world.steer({ right: 0, ahead: 0.3, turn: 0.2, closer: 1 })
  let lowest = Infinity
  page.frames(600, () => { lowest = Math.min(lowest, camera.eye().y) })
  assert.ok(camera.view.distance < 4.1, `${camera.view.distance}`)
  assert.ok(lowest > 2.2, `scende a ${lowest.toFixed(2)} metri`)
})

test('CO-19: si costruisce in pausa, a negozio chiuso e con i clienti dentro: la sagoma è verde e il clic compra', async () => {
  const customer = { who: 5, person: { id: 105, kind: 'customer' as const, look: 1, wardrobe: 1, companions: 0 }, holds: null, face: 'calm' as const, hurry: false }
  const inside = { people: [customer], ...blockOf([segment(5, { fromX: middle(9, 9)[0], fromZ: middle(9, 9)[1], toX: middle(9, 9)[0], toZ: middle(9, 9)[1] })]) }, { shop: open } = snapshot()
  for (const [name, more] of [['in pausa', { paused: true }], ['aperto, con un cliente', { paused: false, ...inside }], ['chiuso', { paused: false, shop: { ...open, state: 'closed' as const } }], ['chiuso e in pausa', { paused: true, shop: { ...open, state: 'closed' as const } }]] as const) {
    const page = await shop(more)
    page.world.hold({ model: 'wall-shelf-small' })
    page.freeze(1)
    page.pointAt(...middle(6, 6))
    page.frames(2)
    page.click()
    assert.deepEqual([page.told('place').length, page.told('sound').filter(({ name: noise }) => noise === 'denied').length], [1, 0], name)
  }
})

test('SC-165: «Tutto il negozio» rimette la prima inquadratura, anche se la vista è girata, spostata e più vicina (AS-50)', async () => {
  const page = await shop(), { camera } = page.painter, first = camera.saved(), still = { right: 0, ahead: 0, turn: 0, closer: 0 }
  assert.equal(first.turn, 0, 'l’ingresso è a sud, verso chi gioca')
  for (const turn of [1, -1]) {
    page.world.steer({ right: 1, ahead: 0.5, turn, closer: 1 })
    page.frames(90)
    page.world.steer(still)
    page.frames(60)
    assert.ok(Math.abs(camera.saved().turn) > 1 && camera.saved().distance < first.distance - 5)
    page.world.flyTo('all')
    page.frames(120)
    const last = page.told('camera').at(-1)?.camera ?? assert.fail('la vista non si è fermata')
    for (const name of ['x', 'z', 'distance', 'turn'] as const) assert.ok(Math.abs(last[name] - first[name]) < 0.01, `${name}: ${last[name]}, all’inizio ${first[name]}`)
  }
})

test('SC-35: il pavimento e i muri non si accendono; un clic su di loro si dice lo stesso, perché chiude la scheda', async () => {
  const page = await shop(), wall = { wall: { ...lot(5, 2), side: 'north' }, side: 1 } as const
  page.painter.thingAt = () => wall
  page.pointAt(...middle(5, 2))
  page.frames(2)
  assert.deepEqual([page.told('over'), page.painter.scene?.over], [[], null])
  page.click()
  assert.deepEqual(page.told('pick').map(({ thing }) => thing), [wall])
})

test('SC-38: con una cosa in mano il clic destro non manda il proprietario', async () => {
  const page = await shop()
  page.world.hold(FRIDGE)
  page.pointAt(...middle(9, 4))
  page.rightClick()
  assert.equal(page.told('walkTo').length, 0)
})

test('SC-164: trascinando con il tasto sinistro si sposta la vista, e il pavimento resta sotto il puntatore', async () => {
  const page = await shop(), { camera } = page.painter
  page.world.flyTo({ cell: lot(8, 8) })
  page.frames(120)
  page.pointAt(...middle(8, 8))
  const { x, z } = camera.saved()
  page.down(); page.move(100, -60); page.up()
  page.frames(200)
  assert.equal(page.told('pick').length, 0, 'un trascinamento non è un clic')
  assert.ok(Math.abs(camera.saved().x - (x - 100 / camera.scale)) < 1e-6)
  assert.ok(Math.abs(camera.saved().z - (z + 60 / camera.scale)) < 1e-6)
})

test('SC-164: un tremito di tre punti è ancora un clic', async () => {
  const page = await shop({ furniture: [shelf()] })
  page.pointAt(...middle(5, 5))
  page.down(); page.move(3, 0); page.up()
  assert.deepEqual(page.told('pick').map(({ thing }) => thing), [{ furniture: 7 }])
})

test('SC-207: la rotella e il pizzico cambiano la distanza e non toccano mai la pagina', async () => {
  const page = await shop(), { camera } = page.painter
  page.world.flyTo({ cell: lot(8, 8) })
  page.frames(120)
  const before = camera.saved().distance
  let stopped = 0
  const preventDefault = (): void => { stopped++ }
  page.wheel({ deltaY: 100, preventDefault })
  const far = camera.saved().distance
  page.wheel({ deltaY: -20, ctrlKey: true, preventDefault })
  assert.ok(far > before && camera.saved().distance < far)
  page.wheel({ deltaX: 300, preventDefault })
  assert.equal(stopped, 3, 'anche scorrendo di lato: altrimenti si torna alla pagina di prima')
})

test('SC-35: ciò che c’è sotto il mouse si dice una volta per fotogramma, con il punto della pagina', async () => {
  const page = await shop({ furniture: [shelf()] })
  page.pointAt(...middle(5, 5))
  page.pointAt(...middle(5, 5))
  page.frames(1)
  const [over, ...rest] = page.told('over')
  assert.equal(rest.length, 0)
  assert.deepEqual(over.thing, { furniture: 7 })
  assert.equal(over.about && 'model' in over.about && over.about.model, 'wall-shelf-small')
  const at = page.painter.camera.toScreen(middle(5, 5)[0], 0, middle(5, 5)[1])
  assert.deepEqual([Math.round(over.x - at.x), Math.round(over.y - at.y)], [40, 30], 'la tela comincia a 40 e 30 punti dall’angolo della pagina')
  page.pointAt(...middle(9, 9))
  page.frames(1)
  assert.equal(page.told('over')[1].thing, null)
})

test('SC-35: con il mouse fermo su un arredo l’etichetta si aggiorna quando cambia un numero, e se non cambia niente non si ripete', async () => {
  const page = await shop({ furniture: [{ ...shelf(), now: furniture(7, 'wall-shelf-small', 1, [5, 5, 2], { shelves: [{ product: 'pasta-penne', units: 0 }] }) }], paused: false })
  let step = 1
  const tell = (...changes: Change[]): void => { page.world.frame(frame(++step, 480_000, [], changes)); page.frames(3) }
  const units = (): (number | null)[] => page.told('over').map(({ about }) => (about && 'shelves' in about ? about.shelves[0].units : null))
  page.pointAt(...middle(5, 5))
  page.frames(3)
  tell({ at: 480_000, is: 'shelf', furniture: 7, shelf: 1, product: 'pasta-penne', units: 12 })
  assert.deepEqual(units(), [0, 12])
  const [first, last] = page.told('over')
  assert.deepEqual([last.x, last.y, last.thing], [first.x, first.y, { furniture: 7 }])
  // cambia un'altra cosa: di questa non c'è niente di nuovo da dire
  tell({ at: 480_000, is: 'price', product: 'riso-carnaroli', price: 199 })
  assert.deepEqual(units(), [0, 12])
  // il mouse va sullo scarico, e intanto lì arriva un collo
  page.painter.thingAt = () => ({ dock: true })
  page.frames(3)
  const crates = (): unknown[] => page.told('over').slice(2).map(({ about }) => about)
  assert.deepEqual(crates(), [{ crates: 0 }])
  tell({ at: 480_000, is: 'price', product: 'riso-carnaroli', price: 189 })
  assert.deepEqual(crates(), [{ crates: 0 }], 'lo ripete a ogni fotogramma')
  tell({ at: 480_000, is: 'dock', crates: [{ product: 'pasta-penne', units: 12 }, null, null, null, null, null] })
  assert.deepEqual(crates(), [{ crates: 0 }, { crates: 1 }])
})

test('SC-164: a tela chiusa nessuno ascolta più: né il mouse, né la misura della finestra, né i fotogrammi', async () => {
  const page = await shop()
  assert.deepEqual(['pointerdown', 'wheel', 'resize', 'frame'].filter((name) => !page.awake.includes(name)), [])
  page.world.close()
  assert.deepEqual(page.awake, [])
  assert.equal(page.painter.closed, true)
})

// ------------------------------------------------------------ dipingere
test('CO-115: il pennello colora ogni casella una volta sola, anche se il gesto è veloce', async () => {
  const page = await shop()
  page.world.hold({ brush: 'floor', whole: false })
  page.pointAt(...middle(3, 5))
  page.down()
  // in un fotogramma solo il mouse attraversa sei caselle, poi torna indietro
  page.pointAt(...middle(9, 5))
  page.frames(1)
  page.pointAt(...middle(4, 5))
  page.up()
  const cells = page.told('brush').flatMap(({ spots }) => spots.map((spot) => 'floor' in spot ? spot.floor.col - 48 : 0))
  assert.deepEqual(cells, [3, 4, 5, 6, 7, 8, 9])
  // un gesto nuovo ricomincia
  page.click()
  assert.equal(page.told('brush').flatMap(({ spots }) => spots).length, 8)
})

test('CO-115: il pennello non esce dalle stanze; con «tutta la stanza» ne prende una intera', async () => {
  const page = await shop()
  page.world.hold({ brush: 'floor', whole: false })
  page.pointAt(...middle(5, 15))
  page.click()
  assert.equal(page.told('brush').length, 0)
  page.world.hold({ brush: 'floor', whole: true })
  // due caselle della stessa stanza sono la stessa stanza: ha un nome solo
  for (const [col, row] of [[5, 5], [9, 9]]) { page.pointAt(...middle(col, row)); page.click() }
  assert.deepEqual(page.told('brush').flatMap(({ spots }) => spots), [1, 2].map(() => ({ room: lot(2, 2), all: 'floor' })))
})

test('CO-115: con il pennello delle pareti conta il muro che si vede: da dentro è la sala, da fuori tutto l’esterno; senza muro niente', async () => {
  const page = await shop(), spots = () => page.told('brush').flatMap((told) => told.spots), outside = { room: { col: 1, row: 1, floor: 0 }, all: 'walls' }
  page.world.hold({ brush: 'walls', whole: false })
  // il muro della facciata: z 77. Appena dentro, appena fuori, e in mezzo alla sala
  for (const z of [76.9, 77.1, 71.95]) { page.pointAt(54.5, z); page.click() }
  const edge = { ...lot(7, 12), side: 'north' }
  assert.deepEqual(spots(), [{ wall: edge, side: 0 }, { wall: edge, side: 1 }])
  page.world.hold({ brush: 'walls', whole: true })
  for (const z of [76.9, 77.1, 71.95]) { page.pointAt(54.5, z); page.click() }
  assert.deepEqual(spots().slice(2), [{ room: lot(2, 2), all: 'walls' }, outside])
  // prima del clic si sa già che cosa si dipingerebbe: lo dice la riga intorno
  page.pointAt(54.5, 77.1)
  page.frames(1)
  assert.deepEqual(page.painter.scene?.brush, outside)
})

test('CO-115: chi prova a dipingere per terra fuori, o allo scarico, legge il perché: una volta per clic, e non trascinando fin lì', async () => {
  const page = await shop(), whys = () => page.told('held').map(({ why, at }) => [why?.code, at])
  page.world.hold({ brush: 'floor', whole: false })
  // passarci sopra non basta
  page.pointAt(...middle(16, 9))
  page.frames(2)
  assert.deepEqual(whys(), [])
  for (const [col, row] of [[16, 9], [5, 15]]) { page.pointAt(...middle(col, row)); page.click() }
  page.frames(2)
  assert.deepEqual(whys(), [['paint.outdoors', null], ['paint.outdoors', null]])
  assert.equal(page.told('brush').length, 0)
  // un gesto cominciato in sala che esce dalla porta dipinge ciò che può, e basta
  page.pointAt(...middle(11, 10))
  page.down()
  page.pointAt(...middle(11, 14))
  page.frames(1)
  page.up()
  assert.deepEqual(page.told('brush').flatMap(({ spots }) => spots), [{ floor: lot(11, 10) }, { floor: lot(11, 11) }])
  assert.equal(whys().length, 2)
  // con il pennello delle pareti in mezzo alla stanza non c'è niente da spiegare
  page.world.hold({ brush: 'walls', whole: false })
  page.pointAt(54.5, 71.95)
  page.click()
  assert.equal(whys().length, 2)
})

test('CO-119: dopo «Applica» le tinte provate restano finché non arriva l’edificio dipinto; dopo un no si continua a provare', async () => {
  const page = await shop(), scene = page.painter.scene ?? assert.fail(), trying = { spots: [{ floor: lot(5, 5) }], tint: 12 }, structure = startStructure()
  page.world.preview(trying)
  page.world.answer({ ok: false, why: { code: 'impossible' } })
  assert.deepEqual([scene.preview, scene.applied], [trying, false])
  page.world.answer({ ok: true })
  // la pagina ha finito, ma il negozio dipinto non è ancora arrivato: tornare al colore di prima sarebbe un lampo
  page.world.preview(null)
  page.frames(3)
  assert.deepEqual([scene.preview, scene.applied], [trying, true])
  page.world.frame(frame(2, 480_000, [], [{ is: 'structure', at: 480_000, structure }], { paused: true }))
  page.frames(2)
  assert.deepEqual([scene.preview, scene.applied], [null, false])
  // se non arriva mai, dopo tre secondi si torna a ciò che c'è davvero
  page.world.preview(trying)
  page.world.answer({ ok: true })
  page.frames(170)
  assert.equal(scene.preview, trying)
  page.frames(15)
  assert.equal(scene.preview, null)
  // annullare prima di «Applica» è subito
  page.world.preview(trying)
  page.world.preview(null)
  assert.equal(scene.preview, null)
})

test('CO-119: il sì a un arredo comprato non è il sì alle tinte che si stanno provando', async () => {
  const page = await shop(), scene = page.painter.scene ?? assert.fail()
  page.world.preview({ spots: [{ floor: lot(5, 5) }], tint: 12 })
  page.world.hold(FRIDGE)
  page.pointAt(...middle(6, 6))
  page.frames(40)
  page.click()
  page.world.answer({ ok: true, made: 9 })
  assert.equal(scene.applied, false)
})

test('CO-115: a ovest della griglia non c’è niente da dipingere, nemmeno se dall’altra parte c’è una stanza', async () => {
  const structure = startStructure()
  structure.rooms[0][cellNumber({ col: COLUMNS, row: 70, floor: 0 })] = 1
  const page = await shop({ structure })
  page.world.hold({ brush: 'floor', whole: false })
  page.pointAt(-0.5, 70.5)
  page.click()
  assert.equal(page.told('brush').length, 0)
})

test('CO-116: il contagocce dice la tinta del pavimento e delle pareti, anche se nessuno le ha mai dipinte; fuori non c’è niente da copiare', async () => {
  const structure = startStructure(), wall: Edge = { ...lot(5, 2), side: 'north' }
  structure.floorTints[0][cellNumber(lot(6, 6))] = 12
  const page = await shop({ structure: { ...structure, wallTints: [{ edge: wall, tints: [null, 16] }] } }), tints = () => page.told('tint').map(({ tint }) => tint)
  page.world.hold({ dropper: true })
  for (const [col, row] of [[6, 6], [7, 6], [16, 9], [5, 15]]) { page.pointAt(...middle(col, row)); page.click() }
  // la sala nasce grigio chiaro, la tinta 3
  assert.deepEqual(tints(), [12, 3])
  for (const side of [1, 0] as const) { page.painter.thingAt = () => ({ wall, side }); page.click() }
  assert.deepEqual(tints().slice(2), [16, 0])
  // sopra un arredo non prende il pavimento che ci sta sotto
  page.painter.thingAt = () => ({ furniture: 7 })
  page.click()
  assert.equal(tints().length, 4)
})

// ------------------------------------------------------------ la vista
/** Ciò che copre la pagina: le barre, e con la scheda aperta anche una striscia a destra. */
const BARS = { top: 44, right: 0, bottom: 56, left: 0 }, CARD = { ...BARS, right: 352 }
const pair = ({ x, y }: { x: number; y: number }): [number, number] => [x, y]

test('AS-59: scelta una cosa in mezzo alla sala, aprendo la scheda il punto dello schermo in cui sta resta lo stesso; scelta una a destra, dopo si vede', async () => {
  const page = await shop({ furniture: [shelf(), { slot: 8, now: furniture(8, 'storage-rack-small', 1, [20, 4, 3]), icon: null }] }), { camera } = page.painter
  page.world.covered(BARS)
  /** Come fa la pagina: il clic sceglie, la scheda si apre e un attimo dopo si sa quanto copre. */
  const choose = (col: number, row: number, id: number): [before: { x: number; y: number }, after: { x: number; y: number }] => {
    page.pointAt(...middle(col, row))
    page.click()
    assert.deepEqual(page.told('pick').at(-1)?.thing, { furniture: id })
    const before = camera.toScreen(...at(col, row))
    page.world.select({ furniture: id })
    page.frames(1)
    page.world.covered(CARD)
    page.frames(59)
    return [before, camera.toScreen(...at(col, row))]
  }
  const [before, after] = choose(5, 5, 7)
  assert.deepEqual(after, before)
  // la si chiude: niente di nuovo
  page.world.select(null)
  page.world.covered(BARS)
  page.frames(60)
  assert.deepEqual(camera.toScreen(...at(5, 5)), before)
  // la scansia in fondo a destra finirebbe sotto la scheda, che comincia a 848
  const [hidden, seen] = choose(20, 4, 8)
  assert.ok(hidden.x > 860, `${hidden.x}`)
  assert.ok(seen.x < 848 - 16 && seen.x > 700, `${seen.x}`)
  assert.ok(Math.abs(seen.y - hidden.y) < 0.01)
  // con la scheda ancora aperta si passa a una cosa che si vede bene: la vista resta dov'è
  const [there, still] = choose(5, 5, 7)
  assert.deepEqual(still, there)
})

test('AS-59: chi porta apposta sotto la scheda ciò che ha scelto ce lo lascia, anche se la scheda cambia altezza', async () => {
  const page = await shop({ furniture: [shelf()] }), { camera } = page.painter
  page.world.select({ furniture: 7 })
  page.world.covered(CARD)
  camera.grab(...pair(camera.toScreen(...at(5, 5))))
  camera.drag(1000, 400)
  camera.release()
  page.frames(120)
  const before = camera.toScreen(...at(5, 5))
  assert.ok(before.x > 900, `${before.x}`)
  page.world.covered({ ...CARD, bottom: 200 })
  page.frames(60)
  assert.deepEqual(camera.toScreen(...at(5, 5)), before)
})

test('AS-59: con la scheda aperta, una cosa scelta dopo che ne era già aperta un’altra non le resta sotto', async () => {
  const page = await shop({ furniture: [shelf(), { slot: 8, now: furniture(8, 'storage-rack-small', 1, [20, 4, 3]), icon: null }] }), { camera } = page.painter
  page.world.select({ furniture: 7 })
  page.world.covered(CARD)
  page.frames(60)
  assert.ok(camera.toScreen(...at(20, 4)).x > 848)
  // la pagina la sceglie da un elenco: sotto la scheda non la si può cliccare
  page.world.select({ furniture: 8 })
  page.frames(60)
  assert.ok(camera.toScreen(...at(20, 4)).x < 848 - 16)
})

test('AS-59: la vista si dice quando si ferma, e riaprendo la partita è la stessa', async () => {
  const page = await shop()
  page.frames(100)
  const before = page.told('camera').length
  page.world.steer({ right: 0, ahead: 1, turn: 1, closer: 0 })
  page.frames(40)
  assert.equal(page.told('camera').length, before, 'mentre si muove non si salva')
  page.world.steer({ right: 0, ahead: 0, turn: 0, closer: 0 })
  page.frames(300)
  assert.equal(page.told('camera').length, before + 1)
  const { camera } = page.told('camera')[before], again = openPage()
  await again.world.open(snapshot(), camera)
  assert.deepEqual(again.painter.camera.saved(), camera)
})

test('AS-107: con «riduci movimento» il volo è un salto', async () => {
  const page = await shop()
  page.world.settings({ quality: 'medium', language: 'it', calm: true })
  page.world.flyTo({ cell: lot(4, 4) })
  page.frames(1)
  const { view } = page.painter.camera
  assert.deepEqual([view.x, view.z], middle(4, 4))
})

test('SC-26: un errore mentre si disegna si dice alla pagina, e i fotogrammi si fermano', async () => {
  const page = await shop({ paused: false })
  page.painter.draw = () => { throw new Error('prova') }
  page.frames(5)
  assert.deepEqual(page.told('broken'), [{ is: 'broken', message: 'prova' }])
})
