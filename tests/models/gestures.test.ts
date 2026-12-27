// I movimenti di people.glb (docs/tecnica/modelli.md, 3: M25 e M19; 8.5). Si prende un gesto giusto, lo si rovina in un modo solo e si
// guarda se la regola se ne accorge. I numeri sono riscritti a mano dal documento.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { checkMotions, checkTake, follower, palmAt, posed } from '../../scripts/models/gestures'
import { corner, readGlb, type Model, type Point, type Shape, type Take, type Track, type Vec3 } from '../../scripts/models/glb'
import type { Motion } from '../../src/shared/motions'
import written from '../../src/shared/motions.json'

const people = readGlb(readFileSync(path.join(ROOT, 'public/models/people.glb'))), motions = written as unknown as Record<string, Motion>
/** Che cosa dice M25 di un movimento, dopo averlo rovinato: le parole che bastano a riconoscere ogni difetto. */
function gesture(name: string, spoil: { take?: (take: Take) => Take; motion?: Partial<Motion> } = {}): string[] {
  const take = people.takes.find((one) => one.name === name) as Take
  return checkTake(people, spoil.take?.(take) ?? take, { ...motions[name], ...spoil.motion }).map(({ rule, text }) => {
    assert.equal(rule, 'M25')
    return /la mano|al contatto|l'anta|la posa|scivola|pavimento|comincia|finisce|dura/.exec(text)?.[0] ?? text
  })
}
/** Lo stesso movimento, fatto in un altro tempo. */
const paced = (by: number) => (take: Take): Take => {
  const slower = (tracks: Map<string, Track>) => new Map([...tracks].map(([bone, { times, values }]) => [bone, { times: times.map((t) => t * by), values }]))
  return { ...take, seconds: take.seconds * by, at: slower(take.at), turn: slower(take.turn) }
}
/** Lo stesso movimento, con un osso più in alto o più in basso. */
const raised = (bone: string, by: number) => (take: Take): Take => {
  const track = take.at.get(bone) as Track
  return { ...take, at: new Map(take.at).set(bone, { ...track, values: track.values.map((x, i) => (i % 3 === 1 ? x + by : x)) }) }
}

test('M25: tutti i movimenti di people.glb passano, e chi prende dietro un’anta non muove mai la mano a più di 2,5 metri al secondo', () => {
  assert.deepEqual(checkMotions(people, motions), [])
  for (const name of ['door_left_low', 'door_left_mid', 'door_left_high', 'door_right_low', 'door_right_mid', 'door_right_high']) {
    const { seconds, door = [0, 0, 0, 0] } = motions[name]
    assert.equal(seconds, 3)
    assert.ok((door[1] - door[0]) * seconds >= 0.65 && (door[3] - door[2]) * seconds >= 0.65, name)
    // lo stesso gesto in 2,2 secondi, com'era prima: le mani corrono, e l'anta sbatte
    assert.deepEqual([...new Set(gesture(name, { take: paced(2.2 / 3), motion: { seconds: 2.2 } }))], ['la mano', "l'anta"], name)
  }
  assert.deepEqual([...new Set(gesture('take_mid', { take: paced(0.5), motion: { seconds: 0.7 } }))], ['la mano'])
})

test('M25: durata, contatto, parte che si ripete e piedi sono quelli scritti in motions.json', () => {
  assert.deepEqual(gesture('take_mid', { motion: { height: 0.95 + 0.019 } }), [])
  assert.deepEqual(gesture('take_mid', { motion: { height: 0.95 + 0.021 } }), ['al contatto'])
  assert.deepEqual(gesture('take_low', { motion: { touch: 0.2 } }), ['al contatto'])
  assert.deepEqual(gesture('door_left_mid', { motion: { repeat: [0.3, 0.722] } }), ['la posa'])
  assert.deepEqual(gesture('take_mid', { motion: { seconds: 1.5 } }).at(0), 'dura')
  // i piedi si guardano uno per volta, con ogni paio di scarpe
  const everyFoot = (text: string) => [...people.shapes.keys()].filter((name) => /^shoes_.*_near$/.test(name)).flatMap(() => [text, text])
  assert.ok(everyFoot('').length >= 6)
  assert.deepEqual(gesture('idle', { take: raised('hips', -0.02) }), everyFoot('pavimento'))
  // un ciclo del passo fa un metro e mezzo: con una strada diversa i piedi scivolano
  assert.deepEqual(gesture('walk', { motion: { stride: 1.2 } }), everyFoot('scivola'))
  assert.deepEqual(checkMotions(people, {}).length, people.takes.length)
})

test('M25: un collo si alza con due mani, e il gesto comincia e finisce come chi lo porta', () => {
  for (const [name, height] of [['lift_low', 0.29], ['lift_mid', 0.7], ['lift_high', 1.23]] as const) {
    assert.equal(motions[name].height, height)
    assert.deepEqual(gesture(name), [], name)
    // i due palmi e il collo: con un'altezza sbagliata non torna più niente
    assert.deepEqual(gesture(name, { motion: { height: height + 0.03 } }), ['al contatto', 'al contatto', 'al contatto'], name)
    // il collo più in alto delle mani, sempre: né al contatto né all'inizio né alla fine sta dove se lo aspetta il gioco
    assert.deepEqual(gesture(name, { take: raised('prop', 0.03) }), ['al contatto', 'comincia', 'finisce'], name)
  }
  assert.deepEqual(checkTake({ ...people, takes: people.takes.filter(({ name }) => name !== 'carry_idle') }, takeOf('lift_mid'), motions.lift_mid).length, 2)
})

const model = (file: string): Model => readGlb(readFileSync(path.join(ROOT, `public/models/furniture/${file}.glb`)))
const pointOf = (its: Model, name: string) => its.points.find((p) => p.name === name) as Point
const takeOf = (name: string) => people.takes.find((one) => one.name === name) as Take
/** Un punto visto da una persona, portato negli assi dell'arredo: lei sta in un suo posto e guarda verso il suo centro. */
const from = ({ at }: Point, [x, y, z]: Vec3): Vec3 => (at[2] > 0 ? [at[0] - x, y, at[2] - z] : [at[0] + x, y, at[2] + z])
const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

test('M19: alla cassa la mano di chi paga arriva sul lettore delle carte, e M29 conta sullo stesso punto', () => {
  const checkout = model('108'), hand = palmAt(people, takeOf('pay'), 0.45, 1)
  assert.ok(apart(from(pointOf(checkout, 'take_1'), hand), pointOf(checkout, 'pay_1').at) < 0.02)
  // 56 cm avanti, 12 a destra, 88 da terra
  assert.ok(apart(hand, [-0.12, 0.88, 0.56]) < 0.01)
  // ci resta un attimo, e poi torna al fianco da dov'era partita
  assert.ok(apart(palmAt(people, takeOf('pay'), 0.5, 1), hand) < 0.01)
  assert.ok(apart(palmAt(people, takeOf('pay'), 1, 1), palmAt(people, takeOf('pay'), 0, 1)) < 0.01)
})

test('M19: chi passa la spesa ha la mano destra sul lettore dei codici, e nessuna delle due entra nel banco', () => {
  const checkout = model('108'), staff = pointOf(checkout, 'staff_1'), near = checkout.shapes.get('near') as Shape, glass = checkout.zones.findIndex(({ name }) => name === 'pane')
  const corners = Array.from({ length: near.position.length / 3 }, (_, i) => i).filter((i) => near.data[i * 4] === glass).map((i) => corner(near, i))
  const [left, right, back, front] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x)), Math.min(...corners.map(([, , z]) => z)), Math.max(...corners.map(([, , z]) => z))]
  const [x, y, z] = from(staff, palmAt(people, takeOf('scan'), 0.45, 1))
  assert.ok(x > left && x < right && z > back && z < front && y > corners[0][1] + 0.04 && y < corners[0][1] + 0.12, `${x} ${y} ${z}`)
  // il piano è a 75 cm: la mano è spessa, il palmo ci passa ad almeno 5 da sopra
  for (let i = 0; i <= 36; i++) for (const side of [0, 1] as const) assert.ok(from(staff, palmAt(people, takeOf('scan'), i / 36, side))[1] > 0.8, `istante ${i / 36}`)
})

test('la chiave di chi monta gira intorno a un bullone fermo, due volte per ogni ciclo', () => {
  const wrench = people.shapes.get('wrench_near') as Shape, build = takeOf('build'), poses = Array.from({ length: 49 }, (_, i) => posed(people, build, (i / 48) * build.seconds))
  const paths = Array.from({ length: wrench.position.length / 3 }, (_, i) => poses.map(follower(people, 'hand_r', corner(wrench, i))))
  const moves = (path: readonly Vec3[]) => Math.max(...path.map((at) => apart(at, path[0])))
  // la testa resta sul bullone, il manico fa più di 20 centimetri
  assert.ok(Math.min(...paths.map(moves)) < 0.03)
  assert.ok(Math.max(...paths.map(moves)) > 0.2)
  const heights = poses.map((_, i) => palmAt(people, build, i / 48, 1)[1]), low = Math.min(...heights), high = Math.max(...heights), middle = (low + high) / 2
  assert.equal(heights.slice(1).filter((y, i) => heights[i] > middle && y <= middle).length, 2)
})

test('chi scuote la testa la gira due volte per parte, e poi guarda di nuovo davanti a sé', () => {
  const shake = takeOf('shake'), nose = follower(people, 'head', [0, 1.3, 0.3])
  /** Di quanti gradi è girata la testa. */
  const turned = (part: number): number => { const pose = posed(people, shake, part * shake.seconds), [x, , z] = nose(pose), at = pose('head').at; return (Math.atan2(x - at[0], z - at[2]) * 180) / Math.PI }
  const turns = Array.from({ length: 61 }, (_, i) => turned(i / 60)), sides = turns.map((a) => (a > 15 ? 1 : a < -15 ? -1 : 0)).filter(Boolean)
  assert.equal(sides.filter((side, i) => side !== sides[i - 1]).length, 4, sides.join(' '))
  for (const part of [0, 1]) assert.ok(Math.abs(turned(part)) < 1)
})
