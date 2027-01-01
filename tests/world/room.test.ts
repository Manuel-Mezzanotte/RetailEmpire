// Le caselle da lasciare libere, dipinte a terra (docs/tecnica/negozio-3d.md, 6.3). I posti sono scritti a mano: la casella (8, 6) del lotto
// ha il mezzo in x 55,5 e z 71,5; la sala va dalla colonna 2 alla 13 e dalla riga 2 alla 11, e sotto ha il muro della facciata.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh } from 'three'
import { checkPlacement, planFrom } from '../../src/rules/placement'
import type { Cell, Edge, Facing } from '../../src/shared/basics'
import { lot } from '../../src/shared/basics'
import type { FurnitureLook } from '../../src/shared/frame'
import type { Reason } from '../../src/shared/reasons'
import type { Held } from '../../src/shared/world'
import { Hand } from '../../src/world/hand'
import type { Mark } from '../../src/world/marks'
import { Marks } from '../../src/world/marks'
import type { Playback } from '../../src/world/playback'
import { Room } from '../../src/world/room'
import { furniture, snapshot } from './shop'

const CHECKOUT = { model: 'checkout-compact' }

/** Una mano e un negozio con qualcosa dentro. `painted`: che cosa c'è a terra con questa cosa in mano, in un posto. */
function floorOf(things: readonly FurnitureLook[] = []) {
  const plan = planFrom(snapshot({ furniture: things.map((now, slot) => ({ slot, now, icon: null })) })), hand = new Hand(), room = new Room()
  const marks = (over: Playback['plan'] = plan): Mark[] => { const list: Mark[] = []; room.mark({ add: (mark: Mark) => { list.push(mark) } } as unknown as Marks, hand, over); return list }
  const point = (what: Held | null, at: Cell | Edge | null, facing: Facing = 2, why: Reason | null = null): void => { hand.hold(null, facing); hand.hold(what, facing); hand.point(at); hand.judged({ why }) }
  /** Con il motivo che danno le regole vere. */
  const refused = (what: { model: string; moving?: number }, col: number, row: number, facing: Facing): readonly [string | undefined, string[]] => {
    const why = checkPlacement(plan, what, { ...lot(col, row), facing }, 1_000_000)
    point(what, lot(col, row), facing, why)
    return [why?.code, marks().map(({ x, z, tint }) => `${x} ${z} ${tint}`).sort()]
  }
  const painted = (what: Held, col: number, row: number, facing: Facing = 2): string[] => { point(what, lot(col, row), facing); return marks().map(({ x, z, tint }) => `${x} ${z} ${tint}`).sort() }
  return { hand, marks, point, painted, refused }
}

test('CO-47, AS-101: con una cassa compatta in mano si schiariscono la casella davanti e quella dietro, e seguono la sagoma', () => {
  const { painted, marks } = floorOf()
  assert.deepEqual(painted(CHECKOUT, 8, 6, 2), ['55.5 70.5 yes', '55.5 72.5 yes'])
  assert.deepEqual(painted(CHECKOUT, 8, 6, 1), ['54.5 71.5 yes', '56.5 71.5 yes'], 'girata, le sue due file girano con lei')
  assert.deepEqual(painted(CHECKOUT, 5, 6, 2), ['52.5 70.5 yes', '52.5 72.5 yes'])
  // ogni quadrato sta dentro la sua casella: fra due si vede il pavimento
  for (const { shape, width, length, alpha } of marks()) assert.ok(shape === 'room' && width < 1 && width > 0.8 && length === width && alpha === 1)
  // uno scaffale largo due caselle ne vuole due, solo davanti
  assert.deepEqual(painted({ model: 'wall-shelf-large' }, 5, 5, 2), ['52.5 71.5 yes', '53.5 71.5 yes'])
})

test('CO-47, AS-101: la casella che non va diventa rossa, e le altre restano chiare', () => {
  // un altro scaffale proprio dietro: è lì che sta chi lavora alla cassa
  const { painted } = floorOf([furniture(1, 'wall-shelf-small', 1, [8, 5, 0])])
  assert.deepEqual(painted(CHECKOUT, 8, 6, 2), ['55.5 70.5 no', '55.5 72.5 yes'])
  // contro la facciata, con il fronte verso il muro: la casella è di là, fuori
  assert.deepEqual(floorOf().painted(CHECKOUT, 8, 11, 2), ['55.5 75.5 yes', '55.5 77.5 no'])
  // di una gondola larga due caselle va male solo metà di un lato
  assert.deepEqual(floorOf([furniture(1, 'wall-shelf-small', 1, [9, 5, 0])]).painted({ model: 'gondola-small' }, 8, 6, 2), ['55.5 70.5 yes', '55.5 72.5 yes', '56.5 70.5 no', '56.5 72.5 yes'])
})

test('CO-47, AS-101: se il posto toglie lo spazio a un altro arredo, la casella che perderebbe è rossa; con un altro motivo no', () => {
  // la cassa 1 guarda a est: davanti ha la casella (6, 6), dietro la (4, 6)
  const { refused } = floorOf([furniture(1, 'checkout-compact', 1, [5, 6, 1])])
  assert.deepEqual(refused(CHECKOUT, 6, 6, 2), ['place.noFront', ['53.5 70.5 yes', '53.5 71.5 no', '53.5 72.5 yes']])
  // una gondola larga due ne copre una sola: è rossa quella, non tutto il suo ingombro
  assert.deepEqual(refused({ model: 'gondola-small' }, 6, 6, 2), ['place.noFront', ['53.5 70.5 yes', '53.5 71.5 no', '53.5 72.5 yes', '54.5 70.5 yes', '54.5 72.5 yes']])
  // davanti alla cassa, ma senza toglierle niente
  assert.deepEqual(refused(CHECKOUT, 8, 6, 2), [undefined, ['55.5 70.5 yes', '55.5 72.5 yes']])
  // sopra la cassa: il motivo è un altro, e il suo spazio non c'entra
  assert.deepEqual(refused(CHECKOUT, 5, 6, 1), ['place.taken', ['51.5 71.5 yes', '53.5 71.5 yes']])
})

test('CL-91, AS-101: di due casse che si guardano è rossa la casella in mezzo, dove le due file si incontrerebbero', () => {
  const { refused } = floorOf([furniture(1, 'checkout-compact', 1, [5, 6, 1])])
  assert.deepEqual(refused(CHECKOUT, 7, 6, 3), ['place.linesMeet', ['53.5 71.5 no', '55.5 71.5 yes']])
})

test('CO-65, AS-101: ciò che si sta spostando non fa diventare rosse le sue caselle', () => {
  const { painted } = floorOf([furniture(7, 'checkout-compact', 1, [8, 5, 2])])
  assert.deepEqual(painted(CHECKOUT, 8, 6, 2), ['55.5 70.5 no', '55.5 72.5 yes'])
  assert.deepEqual(painted({ ...CHECKOUT, moving: 7 }, 8, 6, 2), ['55.5 70.5 yes', '55.5 72.5 yes'])
})

test('AS-101: spariscono appena si posa, a mani vuote e con il puntatore fuori dal negozio; un pezzo di muro non ne ha', () => {
  const { hand, marks, point } = floorOf()
  point(CHECKOUT, lot(8, 6))
  assert.equal(marks().length, 2)
  // il clic: le regole non hanno ancora risposto, ma non servono già più
  assert.ok(hand.ask())
  assert.deepEqual(marks(), [])
  hand.answer({ ok: true })
  hand.hold(null, 2)
  assert.deepEqual(marks(), [])
  // il puntatore esce: il posto di prima non si giudica più, e non deve restare dipinto
  point(CHECKOUT, lot(8, 6))
  assert.equal(marks().length, 2)
  hand.point(null)
  assert.deepEqual(marks(), [])
  point({ piece: 'structure-wall' }, { ...lot(8, 6), side: 'north' })
  assert.deepEqual(marks(), [])
  // dopo un no tornano, per far vedere che cosa non andava
  point(CHECKOUT, lot(8, 6))
  hand.ask()
  hand.answer({ ok: false, why: { code: 'impossible' } })
  assert.equal(marks().length, 2)
})

test('negozio-3d, 6.3: le caselle si chiedono alle regole una volta per posto, non a ogni fotogramma', () => {
  const { hand, marks, point } = floorOf()
  point(CHECKOUT, lot(8, 6))
  const before = marks()
  // con la stessa risposta delle regole la pianta non si guarda più
  assert.deepEqual(marks(null as never), before)
  // quando cambia qualcosa lì sotto il posto si giudica di nuovo, e anche loro
  hand.judged({ why: null })
  assert.deepEqual(marks(planFrom(snapshot({ furniture: [{ slot: 0, now: furniture(1, 'wall-shelf-small', 1, [8, 5, 0]), icon: null }] }))).map(({ tint }) => tint).sort(), ['no', 'yes'])
})

test('AS-101: una casella rossa si vede anche dove la copre ciò che la occupa; le altre no, e a mani vuote non costa niente', () => {
  const marks = new Marks(), [hidden] = marks.mesh.children as Mesh[], count = (): number => (marks.mesh.geometry as InstancedBufferGeometry).instanceCount
  const show = (...tints: readonly ('yes' | 'no')[]): boolean => { marks.clear(); for (const tint of tints) marks.add({ shape: 'room', x: 0, z: 0, width: 0.9, length: 0.9, alpha: 1, tint }); marks.done(); return hidden.visible }
  assert.deepEqual([show('yes', 'yes'), show('yes', 'no'), show('no', 'yes'), show()], [false, true, true, false])
  assert.equal(count(), 0)
  // il rettangolo rosso sotto la sagoma non conta: lei si vede già attraverso le cose
  marks.clear()
  marks.add({ shape: 'spot', x: 0, z: 0, width: 1, length: 1, alpha: 1, tint: 'no' })
  marks.done()
  assert.equal(hidden.visible, false)
  marks.dispose()
})
