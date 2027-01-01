// La regola M25 di docs/tecnica/modelli.md, 3: i movimenti di people.glb, guardati una posa ogni trentesimo di secondo come fa il gioco.
import type { Motion } from '../../src/shared/motions'
import { corner, cross, type Model, type Quat, type Shape, type Take, type Track, type Vec3 } from './glb'
import type { Problem } from './rules'

const POSES = 30
/** Una persona che prende qualcosa muove la mano a due o tre metri al secondo: qui il limite, alla durata naturale. */
const HAND = 2.5
/** Il limite vale per una mano che va a prendere qualcosa. Chi cammina e chi corre fa oscillare le braccia: `walk` arriva a 3,06, e Manuel ha approvato quel passo. */
const SWINGING = ['walk', 'run']
/** Quanto ci mette almeno un'anta ad aprirsi, e altrettanto a chiudersi, in secondi. */
const DOOR = 0.65
/** Quanto si può sbagliare, in metri: l'altezza del palmo al contatto, una posa che deve tornare uguale, un piede che scivola, uno che entra nel pavimento. */
const REACH = 0.02, SAME = 0.01, SLIDE = 0.02, UNDER = 0.01
/** Chi alza un collo. Al contatto la sua base sta tanto così sotto i palmi, e il suo centro tanto così davanti alla persona: è ciò che si aspetta il gioco (src/world/cast.ts). */
const TWO_HANDS = /^lift_/, GRIP = 0.12, SPOT = 0.7

/** Dov'è qualcosa e com'è girato. */
interface Place { at: Vec3; turn: Quat }
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const inside = (place: Place, point: Vec3): Vec3 => plus(place.at, turned(place.turn, point))
const undo = ({ turn: [x, y, z, w] }: Place): Quat => [-x, -y, -z, w]

function turned([x, y, z, w]: Quat, v: Vec3): Vec3 {
  const t = cross([x, y, z], v).map((c) => c * 2) as unknown as Vec3, s = cross([x, y, z], t)
  return [v[0] + w * t[0] + s[0], v[1] + w * t[1] + s[1], v[2] + w * t[2] + s[2]]
}
const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]

/** I numeri di un osso in un istante: fra due scritti si va dritti, e un giro torna lungo uno. */
function during({ times: at, values }: Track, second: number): number[] {
  const parts = values.length / at.length, next = at.findIndex((t) => t >= second)
  const b = next < 0 ? at.length - 1 : next, a = Math.max(0, b - 1), k = b === a || next < 0 ? 1 : (second - at[a]) / (at[b] - at[a])
  const from = values.slice(a * parts, (a + 1) * parts), to = values.slice(b * parts, (b + 1) * parts)
  const side = parts === 4 && from.reduce((sum, x, i) => sum + x * to[i], 0) < 0 ? -1 : 1, mixed = from.map((x, i) => x * (1 - k) * side + to[i] * k)
  const long = parts === 4 ? Math.hypot(...mixed) : 1
  return mixed.map((x) => x / long)
}

/** Dove stanno le ossa in un istante di un movimento; senza movimento, nella forma di partenza. */
export function posed(model: Model, take?: Take, second = 0): (bone: string) => Place {
  const known = new Map<string, Place>(), bones = new Map(model.bones.map((bone) => [bone.name, bone]))
  const find = (name: string): Place => {
    const seen = known.get(name), bone = bones.get(name)
    if (seen || !bone) return seen ?? { at: [0, 0, 0], turn: [0, 0, 0, 1] }
    const at = take?.at.get(name), turn = take?.turn.get(name)
    const own: Place = { at: at ? (during(at, second) as unknown as Vec3) : bone.at, turn: turn ? (during(turn, second) as unknown as Quat) : bone.turn }
    const holder = bone.parent === null ? null : find(bone.parent)
    const place = holder ? { at: inside(holder, own.at), turn: times(holder.turn, own.turn) } : own
    known.set(name, place)
    return place
  }
  return find
}

/** Un punto della forma di partenza, portato da un osso. */
export function follower(model: Model, bone: string, point: Vec3): (pose: (bone: string) => Place) => Vec3 {
  const rest = posed(model)(bone), own = turned(undo(rest), [point[0] - rest.at[0], point[1] - rest.at[1], point[2] - rest.at[2]])
  return (pose) => inside(pose(bone), own)
}

/** Un pezzo addosso a una persona, in una posa e con la sua corporatura: come lo disegna il gioco. `stout`: 0 media, 1 molto robusta. */
export function worn(model: Model, shape: Shape, pose: (bone: string) => Place, stout = 0): Shape {
  const rest = posed(model), { bones = [], shares, stout: wider } = shape
  const position = shape.position.map((x, i) => x + (wider?.[i] ?? 0) * stout)
  bones.forEach((names, i) => {
    const point: Vec3 = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], share = shares?.[i] ?? 1
    const [a, b = a] = names.split('+').map((bone) => {
      const start = rest(bone)
      return inside(pose(bone), turned(undo(start), [point[0] - start.at[0], point[1] - start.at[1], point[2] - start.at[2]]))
    })
    for (const k of [0, 1, 2]) position[i * 3 + k] = a[k] * share + b[k] * (1 - share)
  })
  return { ...shape, position }
}

/** Dov'è un palmo in un punto di un gesto, da 0 a 1. `side`: 0 il sinistro, 1 il destro. */
export function palmAt(model: Model, take: Take, part: number, side: 0 | 1): Vec3 {
  return follower(model, side ? 'hand_r' : 'hand_l', model.palms?.[side] ?? [0, 0, 0])(posed(model, take, part * take.seconds))
}

/** I punti della suola: quelli della scarpa che toccano terra nella forma di partenza. */
function sole(shoes: Shape, side: string): Vec3[] {
  const found = new Map<string, Vec3>()
  for (let i = 0; i < shoes.position.length / 3; i++) {
    const at = corner(shoes, i)
    if (shoes.bones?.[i] === `foot_${side}` && at[1] < 0.003) found.set(at.map((x) => x.toFixed(4)).join(), at)
  }
  return [...found.values()]
}

/** La regola M25 per un movimento: `motion` è la sua voce in motions.json. */
export function checkTake(model: Model, take: Take, motion: Motion): Problem[] {
  const found: string[] = [], { seconds } = motion, frames = Math.round(seconds * POSES), at = (part: number) => posed(model, take, part * seconds)
  const want = (ok: boolean, text: string) => { if (!ok) found.push(text) }
  want(Math.abs(take.seconds - seconds) < 1 / POSES, `dura ${take.seconds.toFixed(2)} secondi, motions.json dice ${seconds}`)
  const palms = (['l', 'r'] as const).map((side, i) => follower(model, `hand_${side}`, model.palms?.[i] ?? [0, 0, 0]))
  const poses = Array.from({ length: frames + 1 }, (_, i) => at(i / frames))

  if (!SWINGING.includes(take.name)) {
    for (const [i, palm] of palms.entries()) {
      const path = poses.map(palm), speeds = path.slice(1).map((p, k) => apart(p, path[k]) * POSES), top = Math.max(...speeds)
      want(top <= HAND, `la mano ${i ? 'destra' : 'sinistra'} va a ${top.toFixed(2)} metri al secondo (istante ${(speeds.indexOf(top) / frames).toFixed(2)}), il massimo è ${HAND}`)
    }
  }
  if (motion.touch !== undefined && motion.height !== undefined) {
    const high = palms[1](at(motion.touch))[1]
    want(Math.abs(high - motion.height) <= REACH, `al contatto il palmo sta a ${high.toFixed(3)} metri, motions.json dice ${motion.height}`)
  }
  if (TWO_HANDS.test(take.name) && motion.touch !== undefined && motion.height !== undefined) {
    const pose = at(motion.touch), left = palms[0](pose)[1], box = pose('prop').at, holds = model.takes.find(({ name }) => name === 'carry_idle')
    want(Math.abs(left - motion.height) <= REACH, `al contatto il palmo sinistro sta a ${left.toFixed(3)} metri, motions.json dice ${motion.height}`)
    want(apart(box, [0, motion.height - GRIP, SPOT]) <= REACH, `al contatto il collo sta a ${box.map((x) => x.toFixed(3)).join(', ')}: dovrebbe stare a 0, ${(motion.height - GRIP).toFixed(2)}, ${SPOT}`)
    // si comincia e si finisce come chi sta fermo con un collo in braccio: così lo stesso gesto serve a prendere e a posare
    const still = holds && posed(model, holds), points = [...palms, (pose: (bone: string) => Place): Vec3 => pose('prop').at]
    for (const part of [0, 1]) {
      const off = still ? Math.max(...points.map((point) => apart(point(at(part)), point(still)))) : Infinity
      want(off <= SAME, `${part ? 'finisce' : 'comincia'} a ${(off * 100).toFixed(1)} cm da carry_idle`)
    }
  }
  if (motion.door) {
    const [starts, open, leaves, shut] = motion.door
    want((open - starts) * seconds >= DOOR && (shut - leaves) * seconds >= DOOR, `l'anta si apre in ${((open - starts) * seconds).toFixed(2)} secondi e si chiude in ${((shut - leaves) * seconds).toFixed(2)}: almeno ${DOOR}`)
  }
  const feet = (['l', 'r'] as const).flatMap((side) => [...model.shapes].filter(([name]) => /^shoes_.*_near$/.test(name)).map(([, shoes]) => sole(shoes, side).map((point) => follower(model, `foot_${side}`, point))))
  // due pose che devono essere la stessa: la parte che si ripete, e l'inizio e la fine di chi va di continuo
  for (const [a, b] of [...(motion.repeat ? [motion.repeat] : []), ...(motion.times === 'loop' ? [[0, 1] as const] : [])]) {
    const one = at(a), two = at(b), most = Math.max(...[...palms, ...feet.flat()].map((point) => apart(point(one), point(two))))
    want(most <= SAME, `fra ${a} e ${b} la posa cambia di ${(most * 100).toFixed(1)} cm: dovrebbe essere la stessa`)
  }
  // i piedi: chi cammina va avanti, e il pavimento gli scorre sotto
  const under = (motion.stride ?? 0) / frames
  for (const points of feet) {
    let slid = 0
    const path = poses.map((pose) => points.map((point) => point(pose)))
    want(Math.min(...path.flat().map(([, y]) => y)) >= -UNDER, `una scarpa entra nel pavimento di ${(-Math.min(...path.flat().map(([, y]) => y)) * 100).toFixed(1)} cm`)
    for (let i = 1; i < path.length; i++) {
      const down = points.map((_, k) => k).filter((k) => path[i][k][1] < 0.004 && path[i - 1][k][1] < 0.004)
      if (!down.length) slid = 0
      else slid += Math.min(...down.map((k) => Math.hypot(path[i][k][0] - path[i - 1][k][0], path[i][k][2] - path[i - 1][k][2] + under)))
      if (slid > SLIDE) { want(false, `un piede a terra scivola di più di ${SLIDE * 100} cm (istante ${(i / frames).toFixed(2)})`); break }
    }
  }
  return found.map((text) => ({ rule: 'M25', text: `${take.name}: ${text}` }))
}

export function checkMotions(model: Model, motions: Readonly<Record<string, Motion>>): Problem[] {
  return model.takes.flatMap((take) => (motions[take.name] ? checkTake(model, take, motions[take.name]) : [{ rule: 'M25', text: `${take.name}: non è in motions.json` }]))
}
