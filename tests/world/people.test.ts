// Dove finiscono i vertici di una persona (docs/tecnica/negozio-3d.md, 4.4): il conto della scheda grafica rifatto qui, con gli stessi numeri
// che riceve. I pezzi sono quelli di public/models/people.glb.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACTION } from '../../src/shared/frame'
import type { PeopleModel, Wear } from '../../src/world/model'
import { jointsOf, underThe, withHangers } from '../../src/world/people'
import { bodiesOf } from './bodies'
import { diskModels } from './disk'
import { runningShop } from './running'
import { blockOf, segment } from './shop'

type At = readonly [number, number, number]
async function people(): Promise<PeopleModel> {
  const model = await diskModels().people()
  assert.ok(model, 'manca public/models/people.glb')
  return model
}
/** Come si muove un pezzo: dove va un suo vertice, in una riga delle pose. Al massimo due ossa a vertice, come nello shader. */
function moving(model: PeopleModel, wear: Wear): (vertex: number, line: number) => At {
  const joints = jointsOf(wear, model.bones), poses = withHangers(model), step = (model.bones.length + 2) * 12
  return (vertex, line) => {
    const [x, y, z] = pointOf(wear, vertex), first = joints[vertex * 4 + 2] / 255, out: [number, number, number] = [0, 0, 0]
    for (const [joint, weight] of [[joints[vertex * 4], first], [joints[vertex * 4 + 1], 1 - first]]) for (let k = 0; k < 3; k++) {
      const at = line * step + joint * 12 + k * 4
      if (weight > 0) out[k] += weight * (poses[at] * x + poses[at + 1] * y + poses[at + 2] * z + poses[at + 3])
    }
    return out
  }
}
const pointOf = ({ at }: Wear, i: number): At => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]
const bagOf = (model: PeopleModel): Wear => {
  const bag = model.pieces.get('bag')
  assert.ok(bag, 'in people.glb manca la busta')
  return bag.near
}
/** Dove va un punto attaccato a un osso solo. */
function carriedBy({ bones, poses }: PeopleModel, bone: string, [x, y, z]: At, line: number): At {
  const at = (line * bones.length + bones.indexOf(bone)) * 12
  return [0, 4, 8].map((k) => poses[at + k] * x + poses[at + k + 1] * y + poses[at + k + 2] * z + poses[at + k + 3]) as unknown as At
}
const far = (a: At, b: At): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const verticesOf = ({ at }: Wear): number[] => Array.from({ length: at.length / 3 }, (_, i) => i)

test('AS-79: i capelli seguono la testa quando si gira o si china, e la pelle non spunta', async () => {
  const model = await people(), lines = Object.values(model.clips).flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i))
  let turned = 0, marked = 0
  for (const [name, { near, far: away }] of model.pieces) if (name.startsWith('hair')) for (const wear of [near, away]) {
    const go = moving(model, wear)
    for (const i of verticesOf(wear)) {
      if (wear.data[i * 4 + 3] === 255) marked++
      if (pointOf(wear, i)[1] < 1.11) continue                          // sotto il mento i capelli lunghi scendono sulle spalle: lì seguono anche il petto (M24)
      for (const line of lines) {
        const rest = pointOf(wear, i), head = carriedBy(model, 'head', rest, line)
        assert.ok(far(go(i, line), head) < 0.001, `${name}: un punto è a ${(far(go(i, line), head) * 100).toFixed(1)} cm da dove lo porta la testa`)
        turned = Math.max(turned, far(rest, head))
      }
    }
  }
  assert.ok(turned > 0.05, 'in nessuna posa la testa si muove: la prova non prova niente')
  assert.ok(marked > 0, 'nessun punto dei capelli ha il quarto numero pieno, quello che si confondeva con ciò che pende')
})

test('AS-90: la busta va dove va il palmo sinistro, e resta dritta mentre il braccio si muove', async () => {
  const model = await people(), near = bagOf(model), go = moving(model, near), { first, last } = model.clips.walk, [palm] = model.palms
  let swung = 0
  for (let line = first; line <= last; line++) {
    const now = carriedBy(model, 'hand_l', palm, line)
    swung = Math.max(swung, far(now, palm))
    for (const i of verticesOf(near)) {
      const [x, y, z] = pointOf(near, i), hung: At = [now[0] + x - palm[0], now[1] + y - palm[1], now[2] + z - palm[2]]
      assert.ok(far(go(i, line), hung) < 0.001, `un punto della busta è a ${(far(go(i, line), hung) * 100).toFixed(1)} cm da dove dovrebbe pendere`)
    }
  }
  assert.ok(swung > 0.15, 'il braccio non si muove: la prova non prova niente')
})

test('negozio-3d, 4.4: pende solo ciò che segue una mano, dalla parte giusta', async () => {
  const { bones } = await people(), of = (name: string): number => bones.indexOf(name), none = of('head')
  const joints = jointsOf({
    // la testa, le due mani, e una mano senza il segno
    bones: Uint8Array.from([of('head'), none, 255, 128, of('hand_l'), of('fore_l'), 128, 128, of('hand_r'), of('fore_r'), 128, 128, of('hand_r'), of('fore_r'), 128, 128]),
    data: Uint8Array.from([0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 254]),
  }, bones)
  assert.deepEqual([0, 4, 8, 12].map((i) => joints[i]), [of('head'), bones.length, bones.length + 1, of('hand_r')])
  // chi pende non sente più l'avambraccio; gli altri come prima
  assert.deepEqual([0, 4, 8, 12].map((i) => joints[i + 2]), [255, 255, 255, 128])
})

test('AS-88: in ogni istante di ogni gesto il centro dell’ombra e dell’anello sta sotto il corpo', async () => {
  const model = await people(), shop = await runningShop(), bodies = bodiesOf(shop.cast, model), { motion } = shop.play, seen = new Map<number, number>()
  let furthest = 0
  shop.run(150, () => {
    for (const { row, x, z } of shop.cast.standing) {
      const action = motion.action(row), [bodyX, bodyZ] = bodies.middle(row), away = Math.hypot(x - bodyX, z - bodyZ)
      // chi monta è chinato in avanti, e il suo centro sta 16 centimetri più in là dei piedi
      assert.ok(away < 0.17, `azione ${action}: l’ombra è a ${away.toFixed(2)} metri dal corpo`)
      seen.set(action, (seen.get(action) ?? 0) + 1)
      furthest = Math.max(furthest, Math.hypot(motion.x[row] - bodyX, motion.z[row] - bodyZ))
    }
  })
  for (const action of [ACTION.idle, ACTION.walk, ACTION.take, ACTION.stock, ACTION.crate, ACTION.scan, ACTION.pay]) assert.ok((seen.get(action) ?? 0) > 50, `nessuno fa l’azione ${action}`)
  // chi apre un frigo fa un passo indietro e uno di lato dentro il movimento: rimasta in mezzo alla casella, l'ombra sarebbe a quasi mezzo metro.
  // Il numero è quello delle ante di adesso (modelli.md, 8): 47 centimetri nel punto più lontano
  assert.ok(furthest > 0.4, `nessuno si allontana dal centro della casella più di ${furthest.toFixed(2)} metri`)
  // e in tutti i movimenti che ci sono, anche quelli che nel negozio finto non fa nessuno
  const under = underThe(model)
  for (const [name, { first, last }] of Object.entries(model.clips)) for (let line = first; line <= last; line++) {
    const [x, z] = bodies.inPose(line)
    assert.ok(Math.hypot(under[line * 2] - x, under[line * 2 + 1] - z) < 0.17, `${name}, riga ${line - first}`)
  }
})

test('CO-124: chi in pausa viene spostato da una posa sta già in piedi nella casella nuova, con i piedi sotto di sé', async () => {
  const shop = await runningShop(20), { play, cast } = shop, { motion } = play, table = cast.recipe.uniforms.uWho.value as { image: { data: Float32Array } }
  shop.run(1)
  // il gioco si ferma, e la vista finisce di mostrare ciò che le regole avevano già deciso
  const says = (...segments: Parameters<typeof blockOf>[0]): void => { assert.ok(play.receive({ step: play.step + 1, pace: 1, now: Math.round(play.clock.rules * 1000), paused: true, changes: [], ...blockOf(segments) })) }
  says()
  for (let i = 0; i < 30; i++) { play.tick(1 / 60); cast.update(1 / 60, true) }
  assert.ok(play.clock.still)
  const [who, row] = [...play.rows].find(([, one]) => motion.action(one) === ACTION.walk) ?? assert.fail('non cammina nessuno'), from = { x: motion.x[row], z: motion.z[row] }
  // com'è disegnato: dove sta, quanto conta la posa di adesso, e di quanto le gambe si allungano verso i piedi
  const drawn = (): { x: number; z: number; pose: number; weight: number; legs: number } => { const [x, , z, , , pose, weight, , , , , , ...legs] = table.image.data.subarray(row * 20, row * 20 + 16); return { x, z, pose, weight, legs: Math.max(...legs.map(Math.abs)) } }
  says(segment(who, { action: ACTION.walk, atOnce: true, fromX: from.x, fromZ: from.z, toX: from.x + 2, toZ: from.z, end: 0.33 }))
  play.tick(0)
  cast.update(0, true)
  const { idle } = (await people()).clips, { x, z, pose, weight, legs } = drawn()
  assert.ok(Math.hypot(x - from.x - 2, z - from.z) < 1e-4, `è a ${x - from.x} metri da dov’era`)
  assert.ok(pose >= idle.first && pose <= idle.last && weight === 1, `la posa ${pose} non è quella di chi sta fermo`)
  assert.ok(legs < 0.01, `un piede è rimasto a ${legs.toFixed(2)} metri`)
})

test('AS-145: quando il petto si gira le gambe restano dove sono, le braccia lo seguono e la testa può andare per conto suo', async () => {
  const model = await people()
  /** Il quarto numero, da −1 a 1: quanto un punto segue il petto; con il segno meno, è della testa. */
  const seen = new Set<string>(), wanted: Readonly<Record<string, number>> = { hips: 0, thigh_l: 0, shin_r: 0, foot_l: 0, foot_r: 0, spine: 0.5, chest: 1, arm_l: 1, hand_l: 1, hand_r: 1, head: -1 }
  for (const [name, { near, far: away }] of model.pieces) for (const wear of [near, away]) for (const i of verticesOf(wear)) {
    const bone = model.bones[wear.bones[i * 4]]
    if (wear.bones[i * 4 + 2] !== 255 || !(bone in wanted)) continue
    seen.add(bone)
    assert.ok(Math.abs(wear.stout[i * 4 + 3] / 127 - wanted[bone]) < 0.01, `${name}, ${bone}: ${wear.stout[i * 4 + 3] / 127}`)
  }
  for (const bone of ['foot_l', 'chest', 'hand_l', 'hand_r', 'head']) assert.ok(seen.has(bone), `nessun punto segue solo ${bone}`)
})
