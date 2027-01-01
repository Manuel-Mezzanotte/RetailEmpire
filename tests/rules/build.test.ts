// «Monta» (capitolo 2, «Consegna e montaggio»): andare al pacco, lavorarci, smettere, riprendere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, fingerprint, pack, takeFrame, unpack, type State } from '../../src/rules'
import { resaleOf } from '../../src/rules/commands/furniture-sell'
import { ownerOf } from '../../src/rules/people/owner'
import { cellsToBuild, facingTo } from '../../src/rules/plan/access'
import { planOf } from '../../src/rules/plan/plan'
import { getById, type FurnitureState } from '../../src/rules/state'
import { cellNumber, lot, type Facing, type Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { ACTION, readSegments } from '../../src/shared/frame'
import { doNow } from './errands'
import { E, N, S, W, put, why, type Piece } from './placing'
import { at, go, inLot, must, newShop, order, sound } from './shop'
import { toHand } from './stock'
import { Viewer } from './viewer'

const SHELF = 'wall-shelf-small'
const build = (furniture: Id): Command => ({ do: 'owner.work', work: { kind: 'build', furniture } })
const move = (furniture: Id, col: number, row: number, facing: Facing): Command => ({ do: 'furniture.move', furniture, place: { ...lot(col, row), facing } })
/** Un pacco già arrivato: la posa deve permetterlo. */
function parcel(state: State, piece: Piece): Id {
  assert.equal(why(state, piece), null, piece.join(' '))
  return put(state, piece, 'parcel')
}
const pieceOf = (state: State, id: Id) => getById(state.furniture, id, 'l’arredo')
const stageOf = (state: State, id: Id) => pieceOf(state, id).state
/** Dov'è il proprietario, da che parte guarda, e che cosa sta facendo. */
const doing = (state: State) => { const { cell, facing, from, gesture } = ownerOf(state); return [inLot(cell), facing, from !== null ? 'cammina' : gesture?.kind ?? 'fermo'] }
/** Passano tanti minuti in un colpo solo, e alla fine si controlla tutto: qui i minuti sono molti, e in mezzo succede poco. */
function pass(state: State, minutes: number): void {
  advance(state, state.now + Math.round(minutes * 1_000))
  sound(state)
}
/** Il proprietario comincia da qui: gli esempi dicono dove aspetta. */
const standAt = (state: State, col: number, row: number): void => { ownerOf(state).cell = cellNumber(at(col, row)) }

test('CO-61: chi monta va al pacco, e ci lavora per i minuti scritti nel catalogo', () => {
  const minutes: readonly (readonly [Piece, number])[] = [
    [[SHELF, 2, 2, S], 15], [['wall-shelf-large', 4, 2, S], 20], [['gondola-small', 4, 6, N], 20], [['fridge-single-door', 7, 2, S], 30],
    [['fridge-double-door', 9, 2, S], 40], [['checkout-compact', 9, 9, E], 30], [['storage-rack-small', 15, 2, S], 20], [['cold-storage-rack', 17, 2, S], 30],
  ]
  for (const [piece, lasts] of minutes) {
    const state = newShop(), id = parcel(state, piece)
    assert.deepEqual(order(state, build(id)), { ok: true })
    while (ownerOf(state).gesture === null) { advance(state, state.now + 100); assert.ok(state.now < 480_000, `${piece[0]}: non ci arriva`) }
    sound(state)
    // il passo finisce a un decimo di minuto preciso, e il gesto comincia lì
    const { since } = ownerOf(state)
    pass(state, (since + lasts * 1_000 - 1 - state.now) / 1_000)
    assert.equal(stageOf(state, id), 'parcel', `${piece[0]}: un attimo prima`)
    pass(state, 0.001)
    assert.deepEqual([stageOf(state, id), state.now - since, state.tasks], ['ready', lasts * 1_000, []], piece[0])
    assert.equal(doing(state)[2], 'fermo', 'finito il lavoro resta dov’è')
  }
})

test('CO-61 e PA-117: da (11, 11) allo scaffale in (2, 2) sono 17 passi e 15 minuti di lavoro, da una casella accanto', () => {
  const state = newShop(), id = parcel(state, [SHELF, 2, 2, S])
  must(state, build(id))
  pass(state, 6.8)
  // davanti, in (2, 3), è lontano uguale: vince chi va a nord più a lungo (PA-116)
  assert.deepEqual(doing(state), [[3, 2], W, 'build'])
  pass(state, 14.9)
  assert.equal(stageOf(state, id), 'parcel')
  pass(state, 0.1)
  assert.equal(stageOf(state, id), 'ready')
  pass(state, 60)
  assert.deepEqual([doing(state), ownerOf(state).heading], [[[3, 2], W, 'fermo'], null])
})

test('il primo giorno dell’esempio ME-E15: lo scaffale è montato alle 08:15, la cassa alle 09:30', () => {
  const state = newShop()
  const till = must(state, { do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(9, 9), facing: E }, cost: 60_000 })
  const shelf = must(state, { do: 'furniture.buy', model: SHELF, place: { ...lot(2, 2), facing: S }, cost: 15_000 })
  must(state, go(2, 3))
  pass(state, 60)
  assert.deepEqual([stageOf(state, shelf), doing(state)], ['parcel', [[2, 3], W, 'fermo']], 'alle 08:00 il pacco è lì, e lui accanto')
  must(state, build(shelf))
  pass(state, 14.9)
  assert.equal(stageOf(state, shelf), 'parcel')
  pass(state, 0.1)
  assert.deepEqual([state.now, stageOf(state, shelf)], [8 * 60_000 + 15_000, 'ready'])
  must(state, go(8, 9))
  pass(state, 45)
  assert.deepEqual([state.now, stageOf(state, till), doing(state)[0]], [9 * 60_000, 'parcel', [8, 9]])
  must(state, build(till))
  pass(state, 29.9)
  assert.equal(stageOf(state, till), 'parcel')
  pass(state, 0.1)
  assert.deepEqual([state.now, stageOf(state, till), doing(state)], [9 * 60_000 + 30_000, 'ready', [[8, 9], E, 'fermo']])
})

test('CO-62: se smette, il lavoro fatto resta e chi riprende parte da lì', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  must(state, build(id))
  // comincia subito; lascia il lavoro dopo 6,35 minuti, e torna mezz'ora dopo
  pass(state, 6.35)
  must(state, { do: 'owner.stop' })
  assert.deepEqual([pieceOf(state, id).built, doing(state), state.tasks], [6_350, [[5, 6], N, 'fermo'], []])
  pass(state, 30)
  assert.equal(pieceOf(state, id).built, 6_350, 'da solo non va avanti')
  must(state, build(id))
  pass(state, 8.6)
  assert.equal(stageOf(state, id), 'parcel')
  pass(state, 0.05)
  assert.deepEqual([stageOf(state, id), pieceOf(state, id).built], ['ready', 0])
  // smettendo tre volte in un minuto non si perde e non si guadagna niente
  const other = parcel(state, [SHELF, 8, 5, S])
  standAt(state, 8, 6)
  for (const minutes of [0.3, 0.25, 0.45]) { must(state, build(other)); pass(state, minutes); must(state, { do: 'owner.stop' }) }
  assert.equal(pieceOf(state, other).built, 1_000)
})

test('PA-32: uno alla volta: il secondo aspetta e comincia da solo quando il primo è finito; un clic sul pavimento li toglie tutti e due', () => {
  const state = newShop(), first = parcel(state, [SHELF, 5, 5, S]), second = parcel(state, [SHELF, 9, 5, S])
  standAt(state, 5, 6)
  must(state, build(first))
  pass(state, 4)
  must(state, build(second))
  assert.deepEqual([state.tasks.map(({ work }) => work), doing(state)[2]], [[{ kind: 'build', furniture: first }, { kind: 'build', furniture: second }], 'build'])
  pass(state, 10.9)
  assert.deepEqual([stageOf(state, first), doing(state)[2]], ['parcel', 'build'])
  // quattro passi, cioè 1,6 minuti: comincia nello stesso istante in cui finisce il primo
  pass(state, 0.2)
  assert.deepEqual([stageOf(state, first), doing(state)[2], state.tasks.map(({ work }) => work)], ['ready', 'cammina', [{ kind: 'build', furniture: second }]])
  pass(state, 1.5)
  assert.equal(doing(state)[2], 'build')
  const third = parcel(state, [SHELF, 12, 2, S])
  must(state, build(third))
  must(state, go(12, 11))
  assert.deepEqual(state.tasks, [])
  pass(state, 60)
  assert.deepEqual([doing(state)[0], stageOf(state, second), stageOf(state, third)], [[12, 11], 'parcel', 'parcel'], 'non li monta nessuno')
})

test('PA-36: non si stanca: dopo un giorno intero di lavoro monta negli stessi minuti del primo pacco', () => {
  const state = newShop(), minutes: number[] = []
  standAt(state, 6, 6)
  for (let time = 0; time < 60; time++) {
    const id = put(state, ['fridge-single-door', 6, 5, S], 'parcel'), start = state.now
    must(state, build(id))
    while (stageOf(state, id) === 'parcel') advance(state, state.now + 1_000)
    minutes.push((state.now - start) / 1_000)
    must(state, { do: 'furniture.sell', furniture: id, value: resaleOf(pieceOf(state, id)) })
  }
  assert.ok(state.now > 1_440_000 + 420_000, 'è passato più di un giorno')
  assert.deepEqual([...new Set(minutes)], [30])
})

test('CO-64: spostando un pacco, chi lo sta montando lo raggiunge e continua; il lavoro già fatto resta', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  must(state, build(id))
  pass(state, 5)
  must(state, move(id, 10, 5, N))
  assert.deepEqual([pieceOf(state, id).built, state.tasks.length], [5_000, 1])
  // da (5, 6) a (10, 6) sono cinque passi senza una curva, cioè 2 minuti; poi gli altri 10
  pass(state, 2)
  assert.deepEqual(doing(state), [[10, 6], N, 'build'])
  pass(state, 9.9)
  assert.equal(stageOf(state, id), 'parcel')
  pass(state, 0.1)
  assert.equal(stageOf(state, id), 'ready')
})

test('se il pacco gira su sé stesso, o si sposta e lui ci è ancora accanto, non smette nemmeno (CO-64)', () => {
  const state = newShop(), small = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  must(state, build(small))
  pass(state, 5)
  must(state, move(small, 5, 5, W))
  pass(state, 10)
  assert.deepEqual([stageOf(state, small), doing(state)[0]], ['ready', [5, 6]])
  // un arredo largo due, spostato di una casella: davanti a lui c'è l'altra metà
  const wide = parcel(state, ['wall-shelf-large', 8, 5, S])
  standAt(state, 8, 6)
  must(state, build(wide))
  pass(state, 5)
  must(state, move(wide, 7, 5, S))
  assert.deepEqual([pieceOf(state, wide).built, doing(state)[2]], [0, 'build'], 'non ha smesso: il conto si fa alla fine')
  pass(state, 15)
  assert.equal(stageOf(state, wide), 'ready')
})

test('se il pacco gli finisce addosso si fa da parte, e poi continua (CO-50, CO-64)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  must(state, build(id))
  pass(state, 5)
  must(state, move(id, 5, 6, S))
  assert.deepEqual([doing(state)[0], pieceOf(state, id).built], [[5, 5], 5_000], 'va a nord, dove prima c’era il pacco')
  // un terzo di secondo per spostarsi, poi i 10 minuti che mancano
  pass(state, 10.3)
  assert.equal(stageOf(state, id), 'parcel')
  pass(state, 0.1)
  assert.deepEqual([stageOf(state, id), doing(state)], ['ready', [[5, 5], S, 'fermo']])
})

test('PA-38: se non c’è strada non parte; se si chiude ne cerca un’altra, e se non c’è si ferma e l’incarico finisce', () => {
  // (2, 2) chiusa fra due muri e due scaffali: la posa non lo permette, e quindi qui i controlli non girano
  const closed = newShop(), hidden = put(closed, [SHELF, 2, 2, S], 'parcel')
  put(closed, [SHELF, 3, 2, S])
  put(closed, [SHELF, 2, 3, E])
  assert.deepEqual(apply(closed, build(hidden)), { ok: false, why: { code: 'walk.noWay' } })
  assert.deepEqual([closed.tasks, ownerOf(closed).wake], [[], null])

  // lo stesso angolo, ancora aperto: si chiude da una parte mentre ci va, e poi anche dall'altra
  const state = newShop(), id = parcel(state, [SHELF, 2, 2, S]), goal = () => { const { goal: cell } = ownerOf(state); return cell === null ? null : inLot(cell) }
  must(state, build(id))
  assert.deepEqual(goal(), [3, 2])
  advance(state, state.now + 800)
  put(state, [SHELF, 3, 2, S])
  assert.deepEqual([goal(), state.tasks.length], [[2, 3], 1], 'dall’altra parte ci si arriva ancora')
  advance(state, state.now + 500)
  assert.equal(doing(state)[2], 'cammina')
  put(state, [SHELF, 2, 3, E])
  assert.deepEqual([goal(), state.tasks], [null, []])
  const { cell } = ownerOf(state)
  advance(state, state.now + 60_000)
  assert.deepEqual([ownerOf(state).cell, doing(state)[2], stageOf(state, id)], [cell, 'fermo', 'parcel'], 'finisce il passo e resta lì')

  // e se si chiude mentre ci lavora, da dove sta ci arriva sempre: finisce il pacco
  const inside = newShop(), parcelInside = put(inside, [SHELF, 5, 5, S], 'parcel')
  standAt(inside, 5, 6)
  apply(inside, build(parcelInside))
  advance(inside, inside.now + 1_000)
  for (const [col, row] of [[4, 5], [6, 5], [5, 4]]) put(inside, [SHELF, col, row, S])
  advance(inside, inside.now + 14_000)
  assert.equal(stageOf(inside, parcelInside), 'ready')
})

test('vendendo il pacco che sta montando l’incarico finisce, e lui resta lì; dentro non c’è più niente da raggiungere (CO-74)', () => {
  const state = newShop(), id = must(state, { do: 'furniture.buy', model: SHELF, place: { ...lot(5, 5), facing: S }, cost: 15_000 })
  standAt(state, 5, 6)
  pass(state, 60)
  must(state, build(id))
  pass(state, 3)
  must(state, { do: 'furniture.sell', furniture: id, value: 4_500 })
  assert.deepEqual([state.tasks, doing(state)], [[], [[5, 6], N, 'fermo']])
  // e se ci stava ancora andando, finisce il passo
  const far = parcel(state, [SHELF, 12, 2, S])
  must(state, build(far))
  pass(state, 0.5)
  must(state, { do: 'furniture.sell', furniture: far, value: 0 })
  assert.deepEqual([state.tasks, doing(state)[2]], [[], 'cammina'])
  const { cell } = ownerOf(state)
  pass(state, 5)
  assert.deepEqual([ownerOf(state).cell, doing(state)[2]], [cell, 'fermo'])
})

test('si monta solo un pacco arrivato e non ancora montato: per il resto il pulsante non c’è (SC-54, CO-63)', () => {
  const state = newShop(), ghost = put(state, [SHELF, 5, 5, S], 'ghost'), ready = put(state, [SHELF, 8, 5, S])
  for (const id of [ghost, ready]) assert.deepEqual(order(state, build(id)), { ok: false, why: { code: 'impossible' } })
  assert.deepEqual(order(state, build(999)), { ok: false, why: { code: 'gone' } })
  assert.deepEqual(state.tasks, [])
})

test('premendo «Monta» due volte non ricomincia e non si ferma: è già in lista (SC-58, PA-128)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  must(state, build(id))
  pass(state, 5)
  const before = fingerprint(state)
  assert.deepEqual(apply(state, build(id)), { ok: false, why: { code: 'work.listed' } })
  assert.equal(fingerprint(state), before)
  pass(state, 10)
  assert.equal(stageOf(state, id), 'ready')
})

test('PA-44: in pausa si ordina e si cambia idea, ma il lavoro comincia quando il tempo riparte', () => {
  const state = newShop(), near = parcel(state, [SHELF, 5, 5, S]), other = parcel(state, [SHELF, 9, 5, S])
  standAt(state, 5, 6)
  must(state, build(near))
  pass(state, 2)
  must(state, { do: 'time.pause', on: true })
  must(state, build(other))
  doNow(state)
  assert.deepEqual([doing(state)[2], state.tasks.map(({ work }) => work)], ['fermo', [{ kind: 'build', furniture: other }, { kind: 'build', furniture: near }]])
  doNow(state)
  advance(state, state.now)
  assert.deepEqual([doing(state)[2], pieceOf(state, near).built], ['fermo', 2_000])
  must(state, { do: 'time.pause', on: false })
  // è rimasto al suo posto: i minuti in tutto sono sempre 15
  pass(state, 13)
  assert.equal(stageOf(state, near), 'ready')
})

test('un ordine dato mentre cammina: finisce il passo, e da lì sceglie la casella più vicina (PA-117)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 12, 6)
  must(state, go(2, 6))
  pass(state, 0.5)
  must(state, build(id))
  assert.deepEqual(doing(state), [[10, 6], W, 'cammina'])
  pass(state, 2.3)
  assert.deepEqual(doing(state), [[5, 6], N, 'build'], 'da (10, 6): cinque caselle, e poi guarda a nord')
})

test('un ordine nuovo mentre cammina: com’era girato non conta più, e la casella la sceglie come da fermo (PA-116)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 8, 5, S])
  standAt(state, 4, 2)
  must(state, go(12, 2))
  advance(state, state.now + 1_000)
  assert.deepEqual(doing(state), [[7, 2], E, 'cammina'])
  must(state, build(id))
  assert.deepEqual(inLot(ownerOf(state).goal ?? 0), [7, 5], 'tre passi a sud, senza nemmeno una curva')
})

test('mentre ci va, una posa che non c’entra non gli cambia la strada (PA-116)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 8, 5, S]), goal = () => inLot(ownerOf(state).goal ?? 0)
  standAt(state, 4, 2)
  must(state, build(id))
  assert.deepEqual(goal(), [8, 4], 'quattro passi a est e due a sud')
  advance(state, state.now + 1_000)
  assert.deepEqual(doing(state), [[7, 2], E, 'cammina'])
  // da fermo in (7, 2) andrebbe in (7, 5), senza curve; ma cammina verso est, e girare adesso o dopo è lo stesso
  put(state, [SHELF, 2, 10, S])
  assert.deepEqual(goal(), [8, 4])
  pass(state, 1.4)
  assert.deepEqual(doing(state), [[8, 4], S, 'build'])
})

test('con la merce in mano non passa dall’ingresso: a un pacco fuori ci va dal retro, e lo monta (CO-12, PA-117)', () => {
  const goes = (prepare: (state: State) => void) => {
    const state = newShop(), id = put(state, ['available-spaces-sign', 14, 12, S], 'parcel'), start = state.now
    prepare(state)
    must(state, build(id))
    while (ownerOf(state).gesture === null) advance(state, state.now + 100)
    sound(state)
    return [doing(state)[0], (ownerOf(state).since - start) / 1_000]
  }
  assert.deepEqual(goes(() => {}), [[13, 12], 1.2], 'tre caselle: esce dall’ingresso')
  // dieci caselle fino al retro, in (14, 4); cinque fino al portone, in (16, 7); sei fino all'altro lato del pacco
  assert.deepEqual(goes((state) => toHand(state, 'rice', 10)), [[15, 12], 8.4], 'fa il giro')
})

test('chi lavora a un arredo guarda verso di lui da ogni casella accanto; una cosa appesa si monta da sotto, guardando la parete (PA-117)', () => {
  const state = newShop(), from = (piece: FurnitureState) => cellsToBuild(planOf(state), piece).map((cell) => [inLot(cell), facingTo(piece, cell)])
  // girata verso est occupa (5, 5) e (5, 6)
  const gondola = pieceOf(state, parcel(state, ['gondola-small', 5, 5, E]))
  assert.deepEqual(from(gondola), [[[5, 4], S], [[4, 5], E], [[6, 5], W], [[4, 6], E], [[6, 6], W], [[5, 7], N]])
  assert.deepEqual(from(pieceOf(state, put(state, ['green-wall', 9, 2, S]))), [[[9, 2], N], [[10, 2], N]])
  assert.throws(() => facingTo(gondola, cellNumber(at(9, 9))), /non è accanto/)
})

test('alla vista: un tratto solo per tutto il gesto, e quanto è montato quando ci si ferma (formati.md, 4)', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S])
  standAt(state, 5, 6)
  takeFrame(state)
  must(state, build(id))
  advance(state, state.now + 100)
  const started = takeFrame(state), [tract, ...others] = readSegments(started), slot = tract.furniture
  assert.equal(others.length, 0)
  assert.deepEqual([tract.action, tract.shelf, tract.units, tract.atOnce], [ACTION.build, 0, 0, false])
  assert.ok(Math.abs(tract.end - tract.start - 15) < 1e-6, 'finisce quando sarà pronto')
  // sta in (5, 6) e guarda verso il pacco: la casella in cui sta è larga un metro
  assert.deepEqual([tract.toX - tract.fromX, tract.toZ - tract.fromZ], [0, -1])
  assert.deepEqual(started.changes.filter(({ is }) => is === 'furniture'), [], 'mentre si monta la vista fa da sola')
  pass(state, 5.9)
  assert.equal(takeFrame(state).count, 0)
  must(state, { do: 'owner.stop' })
  const stopped = takeFrame(state), [idle] = readSegments(stopped), look = stopped.changes.find((change) => change.is === 'furniture')
  assert.deepEqual([idle.action, idle.atOnce, idle.start], [ACTION.idle, true, 0], 'smette subito, da adesso')
  // 6 minuti su 15 sono 400 millesimi
  assert.deepEqual(look && [look.slot, look.now?.state, look.now?.built], [slot, 'parcel', 400])
  must(state, build(id))
  pass(state, 9)
  const [, done] = takeFrame(state).changes.filter((change) => change.is === 'furniture')
  assert.equal(done, undefined)
  assert.equal(stageOf(state, id), 'ready')
})

test('quanto è montato si arrotonda per difetto: finché manca un attimo non è mille su mille', () => {
  const state = newShop(), id = parcel(state, [SHELF, 5, 5, S]), built = () => {
    const looks = takeFrame(state).changes.flatMap((change) => (change.is === 'furniture' && change.now ? [change.now] : []))
    return looks.at(-1)
  }
  assert.equal(built()?.built, 0, 'appena arrivato')
  standAt(state, 5, 6)
  must(state, build(id))
  pass(state, 14.999)
  must(state, { do: 'owner.stop' })
  assert.equal(built()?.built, 999)
  must(state, build(id))
  pass(state, 0.1)
  assert.deepEqual([built()?.state, 'built' in pieceOf(state, id)], ['ready', true])
})

test('una vista che segue i messaggi vede montare come chi arriva adesso', () => {
  const state = newShop(), first = parcel(state, [SHELF, 5, 5, S]), second = parcel(state, ['gondola-small', 8, 5, N]), viewer = new Viewer(state)
  const steps: readonly (readonly [number, Command])[] = [
    [0, build(first)], [30, { do: 'owner.stop' }], [40, build(first)], [70, build(second)], [130, move(second, 8, 8, E)], [170, go(3, 3)], [200, build(second)],
  ]
  for (let step = 0; step < 500; step++) {
    for (const [when, command] of steps) if (when === step) must(state, command)
    advance(state, state.now + 100)
    viewer.next()
    if (step % 5 === 0) viewer.same()
  }
  assert.deepEqual([stageOf(state, first), stageOf(state, second)], ['parcel', 'ready'])
})

test('salvando a metà di un montaggio e riaprendo si continua uguale (PA-94, PA-95)', () => {
  const play = (stopEvery: number): State => {
    let state = newShop()
    const first = put(state, [SHELF, 5, 5, S], 'parcel'), second = put(state, ['gondola-small', 8, 5, N], 'parcel')
    const now = (command: Command) => (): void => { must(state, command) }
    const steps: readonly (readonly [number, () => void])[] = [[3, now(build(first))], [90, now(build(second))], [97, () => doNow(state)], [160, () => doNow(state)], [161, now(move(first, 10, 8, S))]]
    for (let step = 0; step < 700; step++) {
      for (const [when, act] of steps) if (when === step) act()
      advance(state, state.now + 100)
      if (stopEvery > 0 && step % stopEvery === 0) state = unpack(JSON.parse(JSON.stringify(pack(state))))
    }
    sound(state)
    assert.deepEqual([stageOf(state, first), stageOf(state, second)], ['ready', 'ready'])
    return state
  }
  const never = fingerprint(play(0))
  for (const every of [1, 7, 50]) assert.equal(fingerprint(play(every)), never, `riaperta ogni ${every} passi`)
})
