// Le regole di docs/tecnica/modelli.md, 3: ognuna guarda i dati di un .glb e dice che cosa non va. Qui non si apre nessun file e non si
// stampa niente. M25 è in gestures.ts, M27 in sheets.ts, M28 in sign.ts; M13 è in tests/models/room.test.ts; M19 e M20 non si vedono da un file.
import type { PaintNames } from '../../src/shared/models'
import { words, type Row } from './catalog'
import { bounds, corner, cross, dot, firstHit, minus, triangles, type Model, type Point, type Shape, type Vec3 } from './glb'
import { fightsIn, summary } from './same-plane'

export interface Problem { rule: string; text: string }
export interface Limit { near: number; far: number; packed: number }

const MM = 0.001
const names = {
  furniture: /^(near|far|board_\d+_\d+|price_\d+|take_\d+|staff_\d+|stand_\d+|seat_\d+|goods_\d+|lend_\d+|pay_\d+|pivot_\d+|top_\d+|lamp_\d+|text_\d+|mark_(gaps|arrow|side))$/,
  shape: /^(near|far)$/,
  open: /^(near|far|board_1_1)$/,             // un collo aperto dice dov'è il suo fondo
}
/** I colori di partenza dei muri hanno un nome: di che tinta sono lo sa il gioco, stanza per stanza (sezione 4). */
const starts = { building: /^(wall|outside|band|trim|frame|#[0-9a-f]{6})$/, other: /^(main|second|#[0-9a-f]{6})$/ }
const round = (x: number) => Math.round(x * 1000) / 1000
const centimetres = (x: number) => `${Math.round(x * 1000) / 10} cm`

/** Ciò che è dipinto o steso sull'asfalto del piazzale, senza spessore: strisce, corsie, marciapiede. */
const isPainted = (row: Row): boolean => row.posa === 'piazzale' && Number(row.alto) === 0
/** Le casse, con chi serve o automatiche: il loro ripiano è delle buste di carta, che non hanno un prezzo e che nessun cliente prende (ME-112). */
const isCheckout = (row: Row): boolean => row.categoria === 'Casse e pagamenti' && Number(row.ripiani || 0) > 0
/** I limiti della tabella 3.3. */
export function furnitureLimit(row: Row): Limit {
  const cells = Number(row.largo) * Math.max(1, Number(row.profondo))
  if (row.posa === 'a-terra' || isPainted(row)) return { near: 300, far: 60, packed: 6 * 1024 }
  if (cells <= 1) return { near: 2400, far: 300, packed: 28 * 1024 }
  if (cells <= 2) return { near: 3000, far: 400, packed: 28 * 1024 }
  return { near: 4500, far: 600, packed: 28 * 1024 }
}
export function shapeLimit(row: Row): Limit {
  if (row.gruppo === 'fresco') return { near: 400, far: 60, packed: 6 * 1024 }
  if (row.gruppo === 'oggetto') return Number(row.larga_cm) * Number(row.profonda_cm) > 1600 ? { near: 1500, far: 200, packed: 12 * 1024 } : { near: 400, far: 80, packed: 6 * 1024 }
  return { near: 180, far: 60, packed: 4 * 1024 }
}

/** Di quanto può spostarsi un punto in una persona molto robusta: il gioco tiene questi numeri in un byte ciascuno, da −10 a +10 cm. */
const STOUTEST = 0.1

// ------------------------------------------------------------------------------------------- ciò che vale per ogni file
export function checkFile(model: Model, name: string, allowed: RegExp): Problem[] {
  const found: Problem[] = []
  const want = (ok: boolean, rule: string, text: string) => { if (!ok) found.push({ rule, text }) }
  want(model.roots.length === 1, 'M5', `alla radice ci sono ${model.roots.length} oggetti, dev'essercene uno`)
  want(model.roots[0] === name, 'M5', `la radice si chiama «${model.roots[0]}», non «${name}»`)
  const inside = model.names.filter((n) => n !== model.roots[0])
  for (const n of inside.filter((n) => !allowed.test(n))) want(false, 'M5', `«${n}» non è un nome della tabella 3.2`)
  for (const n of new Set(inside.filter((n, i) => inside.indexOf(n) !== i))) want(false, 'M5', `il nome «${n}» c'è due volte`)
  for (const m of model.materials) want(m === 'opaque' || m === 'glass', 'M6', `materiale «${m}»: valgono solo opaque e glass`)
  for (const [what, count] of Object.entries(model.extra)) want(count === 0 || (what === 'animations' && name === 'people'), 'M6', `contiene ${count} ${what}`)
  want(model.zones.length > 0 && model.zones.length <= 16, 'M7', `ha ${model.zones.length} zone di colore, il massimo è 16`)
  want(new Set(model.zones.map((z) => z.name)).size === model.zones.length, 'M7', 'due zone hanno lo stesso nome')
  for (const z of model.zones) {
    want(z.metal <= 0.35, 'M9', `la zona ${z.name} ha metallo ${z.metal}: senza riflessi si vede nera`)
    want((name === 'building' ? starts.building : starts.other).test(z.start), 'M7', `la zona ${z.name} parte da «${z.start}», che non è un colore`)
    want([z.rough, z.metal, z.glow].every((x) => typeof x === 'number' && x >= 0 && x <= 1), 'M7', `la zona ${z.name} ha numeri fuori da 0-1`)
  }
  return found
}

/** Ciò che vale per ogni forma: zone, ombre, numeri, triangoli. `near` e `far` insieme. `whole`: ciò che si guarda da ogni parte (M21), se non è `far`; `leaning`: sta sempre appoggiato a qualcosa, e dietro può essere aperto. */
export function checkPair(model: Model, near: Shape | undefined, far: Shape | undefined, limit: { near: number; far: number }, lit = true, whole = far, leaning = false): Problem[] {
  const found: Problem[] = []
  const want = (ok: boolean, rule: string, text: string) => { if (!ok) found.push({ rule, text }) }
  want(near !== undefined, 'M5', 'manca la forma da vicino')
  want(far !== undefined, 'M5', 'manca la forma da lontano')
  if (!near || !far) return found
  for (const [name, shape, most] of [['near', near, limit.near], ['far', far, limit.far]] as const) {
    want(triangles(shape) <= most, 'M15', `${name}: ${triangles(shape)} triangoli, il limite è ${most}`)
    want(shape.largest <= 65535, 'M17', `${name}: una parte ha ${shape.largest} vertici, il limite è 65.535`)
    want([...shape.position, ...shape.normal, ...shape.data].every(Number.isFinite), 'M17', `${name}: ci sono numeri non validi, o manca _DATA`)
    want(!shape.stout || (shape.stout.length === shape.position.length && shape.stout.every((x) => Math.abs(x) <= STOUTEST)), 'M17', `${name}: chi è molto robusto si allarga di più di ${centimetres(STOUTEST)} in un punto, o qualche punto non sa di quanto`)
    let crooked = 0
    for (let i = 0; i < shape.normal.length; i += 3) if (Math.abs(Math.hypot(shape.normal[i], shape.normal[i + 1], shape.normal[i + 2]) - 1) > 0.02) crooked++
    want(crooked === 0, 'M17', `${name}: ${crooked} normali non sono lunghe 1`)

    const tone = model.zones.map(() => ({ area: 0, light: 0 }))
    let flat = 0
    let darkest = 1
    for (let t = 0; t < shape.glass.length; t++) {
      const at = [0, 1, 2].map((k) => shape.index[t * 3 + k])
      const [a, b, c] = at.map((i) => corner(shape, i))
      const area = Math.hypot(...cross(minus(b, a), minus(c, a))) / 2
      if (area < 1e-9) flat++
      const zone = tone[Math.round(shape.data[at[0] * 4])]
      if (!zone || shape.glass[t]) continue
      zone.area += area
      zone.light += (area * at.reduce((sum, i) => sum + shape.data[i * 4 + 2], 0)) / 3
    }
    want(flat === 0, 'M17', `${name}: ${flat} triangoli piatti`)
    found.push(...checkDoubled(model, name, shape))
    const used = new Set<number>()
    for (let i = 0; i < shape.data.length; i += 4) {
      used.add(shape.data[i])
      darkest = Math.min(darkest, shape.data[i + 2])
      if (shape.data[i + 2] < 0 || shape.data[i + 2] > 1.0001) { want(false, 'M10', `${name}: ombre fuori da 0-1`); break }
    }
    want([...used].every((z) => Number.isInteger(z) && z >= 0 && z < model.zones.length), 'M7', `${name}: un vertice ha una zona fuori elenco`)
    if (lit) want(darkest < 0.95, 'M10', `${name}: le ombre non sono cotte`)
    model.zones.forEach((zone, i) => {
      if (!zone.start.startsWith('#') || tone[i].area === 0) return
      const [r, g, b] = [1, 3, 5].map((k) => parseInt(zone.start.slice(k, k + 2), 16) / 255)
      const shade = tone[i].light / tone[i].area
      want(r * 0.3 + g * 0.59 + b * 0.11 <= 0.35 || shade >= 0.3, 'M10', `${name}: la zona chiara ${zone.name} ha un'ombra media di ${shade.toFixed(2)}, sotto 0,30`)
    })
  }
  const [a, b] = [bounds(near), bounds(far)]
  for (let k = 0; k < 3; k++) {
    const gap = Math.max(Math.abs(a.low[k] - b.low[k]), Math.abs(a.high[k] - b.high[k]))
    want(gap <= 0.05, 'M16', `da vicino e da lontano la sagoma cambia di ${centimetres(gap)} lungo ${'xyz'[k]}`)
  }
  const open = backs(whole ?? far, leaning)
  want(open < 0.1, 'M21', `dietro è aperto: ${Math.round(open * 100)} raggi su 100 arrivano sul rovescio di una faccia`)
  return [...found, ...checkColours(model, near, far)]
}

/** Una tinta che si nota: i colori dell'azienda, o un colore vivo. Grigi, bianchi e vetro no. */
function strong(start: string): boolean {
  if (!start.startsWith('#')) return ['main', 'second', 'band', 'trim'].includes(start)
  const rgb = [1, 3, 5].map((k) => parseInt(start.slice(k, k + 2), 16) / 255)
  return Math.max(...rgb) - Math.min(...rgb) >= 0.2
}
/** Quanto si vede ogni zona dalla telecamera del gioco, in media fra otto direzioni. Non conta ciò che copre, ma vale lo stesso da vicino e da lontano. */
function shown(model: Model, shape: Shape): number[] {
  const out = model.zones.map(() => 0), down = (48 * Math.PI) / 180
  const cameras = Array.from({ length: 8 }, (_, i): Vec3 => [Math.sin(down) * Math.sin((i * Math.PI) / 4 + 0.13), Math.cos(down), Math.sin(down) * Math.cos((i * Math.PI) / 4 + 0.13)])
  for (let t = 0; t < shape.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(shape, shape.index[t + k])), side = cross(minus(b, a), minus(c, a))
    out[Math.round(shape.data[shape.index[t] * 4])] += cameras.reduce((sum, camera) => sum + Math.max(0, dot(side, camera)), 0) / 16
  }
  return out
}
/** M26: una tinta forte che da vicino copre almeno l'1% di ciò che si vede, da lontano ne tiene almeno tre decimi. Se no il cambio di forma si nota. */
export function checkColours(model: Model, near: Shape, far: Shape): Problem[] {
  const close = shown(model, near), distant = shown(model, far), whole = close.reduce((sum, x) => sum + x, 0)
  return model.zones.flatMap((zone, i) => {
    if (!strong(zone.start) || close[i] < whole * 0.01 || distant[i] >= close[i] * 0.3) return []
    return [{ rule: 'M26', text: `da lontano la zona ${zone.name} quasi sparisce: se ne vede il ${Math.round((distant[i] / close[i]) * 100)}% di quanta se ne vede da vicino` }]
  })
}

/** M22: le facce di una forma che stanno una sull'altra sullo stesso piano, entro un millimetro, raccolte per zone. */
function checkDoubled(model: Model, name: string, shape: Shape): Problem[] {
  const about = (vertex: number) => model.zones[shape.data[vertex * 4]]?.name ?? '?'
  return summary(fightsIn([{ at: shape.position, index: shape.index, name, about }], { close: 0.001, alike: false })).map((text) => ({ rule: 'M22', text: `una sull'altra sullo stesso piano: ${text}` }))
}

/** Le parti che ogni persona ha addosso: il nome di un capo comincia con la sua (sezione 8.2). */
const WORN = ['body', 'hair', 'top', 'pants', 'shoes']
/** Un capo addosso a una persona intera: da solo è aperto in vita o alla caviglia, dove lo copre un altro. */
export function dressed(model: Model, piece: string, detail: 'near' | 'far' = 'far'): Shape {
  const part = (name: string) => name.split('_')[0]
  const names = [...model.shapes.keys()].filter((name) => name.endsWith('_far')).map((name) => name.slice(0, -4))
  const worn = WORN.map((which) => (part(piece) === which ? piece : names.find((name) => part(name) === which)))
  return joined([...new Set([piece, ...worn])].flatMap((name) => model.shapes.get(`${name}_${detail}`) ?? []))
}
function joined(shapes: Shape[]): Shape {
  const index: number[] = []
  let before = 0
  for (const shape of shapes) {
    for (const i of shape.index) index.push(before + i)
    before += shape.position.length / 3
  }
  const all = (field: 'position' | 'normal' | 'data') => Float32Array.from(shapes.flatMap((shape) => [...shape[field]]))
  return { position: all('position'), normal: all('normal'), data: all('data'), uv: null, index: Uint32Array.from(index), glass: Uint8Array.from(shapes.flatMap((shape) => [...shape.glass])), largest: before }
}

/** I pezzi staccati di una forma: per ognuno, i suoi triangoli. Due vertici nello stesso posto sono lo stesso punto. */
export function islands(shape: Shape): number[][] {
  const spot = new Map<string, number>()
  const of = Array.from({ length: shape.position.length / 3 }, (_, i) => {
    const key = corner(shape, i).map((x) => Math.round(x * 1e5)).join()
    if (!spot.has(key)) spot.set(key, spot.size)
    return spot.get(key)!
  })
  const parent = [...spot.values()]
  const root = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  for (let t = 0; t < shape.index.length; t += 3) for (const k of [1, 2]) parent[root(of[shape.index[t]])] = root(of[shape.index[t + k]])
  const groups = new Map<number, number[]>()
  for (let t = 0; t < shape.index.length / 3; t++) {
    const group = root(of[shape.index[t * 3]])
    groups.set(group, [...(groups.get(group) ?? []), t])
  }
  return [...groups.values()]
}

/** Solo certi triangoli di una forma. */
function only(shape: Shape, kept: readonly number[]): Shape {
  return { ...shape, index: Uint32Array.from(kept.flatMap((t) => [...shape.index.subarray(t * 3, t * 3 + 3)])), glass: Uint8Array.from(kept.map((t) => shape.glass[t])) }
}

/** L'ultima volta che un raggio attraversa la forma: quanto è lontana, da quel punto e in quella direzione, la sua pelle di fuori. */
export function outermost(shape: Shape, from: Vec3, way: Vec3): number {
  let far = -Infinity
  for (let t = 0; t < shape.index.length; t += 3) {
    const a = corner(shape, shape.index[t]), u = minus(corner(shape, shape.index[t + 1]), a), v = minus(corner(shape, shape.index[t + 2]), a)
    const side = cross(way, v), area = dot(u, side)
    if (Math.abs(area) < 1e-12) continue
    const s = minus(from, a), p = dot(s, side) / area, q = cross(s, u), r = dot(way, q) / area
    if (p < -1e-6 || r < -1e-6 || p + r > 1 + 1e-6) continue
    far = Math.max(far, dot(v, q) / area)
  }
  return far
}

/** Quanto i capelli devono stare sopra la testa, e quanto vicino al loro bordo non si guarda: lì finiscono sulla pelle. */
const HAIR_ABOVE = 0.002, HAIRLINE = 4
/** La punta del mento: più in basso i capelli lunghi scendono sulle spalle, e seguono anche il petto. */
const CHIN = 1.11
/**
 * M24: la testa resta sotto i capelli. Fin sotto il mento tutti e due seguono solo l'osso della testa, e per questo vale in ogni posa. Dal centro della testa si
 * guarda verso ogni vertice, metà lato e centro di faccia dell'una e degli altri: la pelle non deve mai essere più in fuori.
 */
export function checkHair(body: Shape, hair: Shape): Problem[] {
  const loose = hair.bones?.filter((bone, i) => bone !== 'head' && hair.position[i * 3 + 1] > CHIN).length ?? 0
  if (loose) return [{ rule: 'M24', text: `${loose} punti dei capelli non seguono solo la testa: quando si gira, la pelle spunta` }]
  // la testa è il pezzo del corpo che arriva più in alto: misure sue, senza le mani
  const size = (group: readonly number[]) => bounds({ ...body, position: Float32Array.from(group.flatMap((t) => [0, 1, 2].flatMap((k) => corner(body, body.index[t * 3 + k])))) })
  const top = islands(body).reduce((best, group) => (size(group).high[1] > size(best).high[1] ? group : best))
  const head = only(body, top), { low, high } = size(top)
  const middle = low.map((x, k) => (x + high[k]) / 2) as unknown as Vec3
  const toward = (p: Vec3): Vec3 => { const d = minus(p, middle), long = Math.hypot(...d); return [d[0] / long, d[1] / long, d[2] / long] }
  const ways: Vec3[] = []
  for (const shape of [head, hair]) for (let t = 0; t < shape.index.length; t += 3) {
    const at = [0, 1, 2].map((k) => corner(shape, shape.index[t + k]))
    for (const [a, b, c] of [[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8], [4, 4, 1], [4, 1, 4], [1, 4, 4]]) ways.push(toward([0, 1, 2].map((k) => (at[0][k] * a + at[1][k] * b + at[2][k] * c) / (a + b + c)) as unknown as Vec3))
  }
  let worst = Infinity, wrong = 0
  let where = ''
  const inside = (way: Vec3): boolean => {                            // tutto intorno ci sono ancora capelli: non è il bordo
    const side = toward(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]).map((x, k) => x + middle[k]) as unknown as Vec3), up = cross(way, side)
    const tan = Math.tan((HAIRLINE * Math.PI) / 180)
    return Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).every((a) => {
      const near = way.map((x, k) => x + tan * (side[k] * Math.cos(a) + up[k] * Math.sin(a))) as unknown as Vec3
      return outermost(hair, middle, near) > 0
    })
  }
  for (const way of ways) {
    const above = outermost(hair, middle, way)
    if (above <= 0) continue
    const by = above - outermost(head, middle, way)
    if (by >= HAIR_ABOVE || !inside(way)) continue
    wrong++
    if (by < worst) { worst = by; where = `(${way.map((x) => x.toFixed(2)).join(', ')})` }
  }
  return wrong ? [{ rule: 'M24', text: `la testa buca i capelli in ${wrong} punti: il peggiore, verso ${where}, ${worst < 0 ? `esce di ${centimetres(-worst)}` : `ha solo ${centimetres(worst)} di capelli sopra`}` }] : []
}

/** Le zone usate almeno da una forma: ognuna deve servire (M7). */
export function unusedZones(model: Model): Problem[] {
  const used = new Set<number>()
  for (const shape of model.shapes.values()) for (let i = 0; i < shape.data.length; i += 4) used.add(shape.data[i])
  return model.zones.filter((_, i) => !used.has(i)).map((zone) => ({ rule: 'M7', text: `la zona ${zone.name} non la usa nessuno` }))
}

/** Quanti raggi, su quelli che toccano la forma, arrivano sul rovescio: da otto direzioni, con l'inclinazione del gioco. `leaning`: solo da davanti. */
export function backs(shape: Shape, leaning = false, side = 22): number {
  const { low, high } = bounds(shape)
  const middle: Vec3 = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2]
  const reach = Math.hypot(...minus(high, low)) / 2
  const down = (48 * Math.PI) / 180
  let touched = 0
  let wrong = 0
  for (let turn = 0; turn < 8; turn++) {
    const a = (turn * Math.PI) / 4 + 0.13                              // un po' storto: mai radente a una faccia
    const toCamera: Vec3 = [Math.sin(down) * Math.sin(a), Math.cos(down), Math.sin(down) * Math.cos(a)]
    if (leaning && toCamera[2] <= 0) continue
    const way: Vec3 = [-toCamera[0], -toCamera[1], -toCamera[2]]
    const right: Vec3 = [Math.cos(a), 0, -Math.sin(a)]
    const up = cross(toCamera, right)
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
      const [u, v] = [((i + 0.5) / side - 0.5) * 2 * reach, ((j + 0.5) / side - 0.5) * 2 * reach]
      const from = middle.map((m, k) => m + toCamera[k] * reach * 2 + right[k] * u + up[k] * v) as unknown as Vec3
      const hit = firstHit(shape, from, way)
      if (!hit) continue
      touched++
      if (!hit.front) wrong++
    }
  }
  return touched === 0 ? 0 : wrong / touched
}

// ------------------------------------------------------------------------------------------- le etichette
/**
 * Se una scritta su questa faccia si vede dritta. La telecamera sta sempre in alto, da qualunque parte: contano solo le facce che vede. Chi
 * guarda sta davanti alla faccia; se la faccia guarda anche in su, può stare davanti al modello. `down`: dove va, sulla faccia, il basso del testo.
 */
function upright(face: Vec3, down: Vec3): boolean {
  const long = Math.hypot(...face), up = face[1] / long, aside = Math.hypot(face[0], face[2]) / long
  const fine = (x: number, z: number) => x * down[0] - down[1] + z * down[2] > 0
  return up + aside <= 0 || (aside > 0.05 && fine(face[0] / long / aside, face[2] / long / aside)) || (up > 0.4 && fine(0, 1))
}

/** M18: il testo si legge da sinistra a destra, dritto, e mai a specchio. Nel file la v cresce verso il basso, come in un'immagine. */
export function checkLabels(model: Model): Problem[] {
  const zone = model.zones.findIndex((z) => z.name === 'label')
  if (zone < 0) return []
  const found: Problem[] = []
  for (const [name, shape] of model.shapes) {
    let mirrored = 0
    let blank = 0
    let all = 0
    let crooked = 0
    for (let t = 0; t < shape.glass.length; t++) {
      const at = [0, 1, 2].map((k) => shape.index[t * 3 + k])
      if (shape.data[at[0] * 4] !== zone) continue
      const uv = at.map((i) => (shape.uv ? [shape.uv[i * 2], shape.uv[i * 2 + 1]] : [0, 0]))
      const [a, b, c] = at.map((i) => corner(shape, i))
      const [e1, e2] = [minus(b, a), minus(c, a)]
      const [u1, v1, u2, v2] = [uv[1][0] - uv[0][0], uv[1][1] - uv[0][1], uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]]
      const area = u1 * v2 - u2 * v1
      if (Math.abs(area) < 1e-9) { blank++; continue }
      const right = e1.map((x, k) => (x * v2 - e2[k] * v1) / area) as unknown as Vec3
      const down = e1.map((x, k) => (e2[k] * u1 - x * u2) / area) as unknown as Vec3
      const face = cross(e1, e2)
      // guardando la faccia da davanti, destra × basso va verso l'interno: se no, il testo è a specchio
      if (dot(cross(right, down), face) >= 0) mirrored++
      all += Math.hypot(...face)
      if (!upright(face, down)) crooked += Math.hypot(...face)
    }
    if (blank) found.push({ rule: 'M18', text: `${name}: ${blank} triangoli dell'etichetta sono senza coordinate` })
    if (mirrored) found.push({ rule: 'M18', text: `${name}: l'etichetta è a specchio` })
    // una scheggia sullo spigolo di dietro non porta scritte: conta solo se è un pezzo di etichetta
    if (crooked > all / 100) found.push({ rule: 'M18', text: `${name}: l'etichetta è capovolta` })
  }
  return found
}

// ------------------------------------------------------------------------------------------- gli arredi
interface Place { x: number; z: number; boards: number[] }

/** I posti che un arredo deve avere su un accesso (CO-46), e i ripiani che si usano da ognuno (PA-124). Ogni lato si conta da sinistra. */
export function places(row: Row, access: string): Place[] {
  const [width, depth, shelves] = [Number(row.largo), Math.max(1, Number(row.profondo)), Number(row.ripiani || 0)]
  const sides: Record<string, string[]> = { nessuno: [], fronte: ['front'], retro: ['back'], 'due-lati': ['front', 'back'], tutti: ['front', 'back', 'left', 'right'] }
  const two = row.accesso_clienti === 'due-lati'                          // una gondola: la prima metà dei ripiani è sul fronte, l'altra dietro
  const list: Place[] = []
  for (const side of sides[access] ?? []) {
    const long = side === 'front' || side === 'back' ? width : depth
    const own = two ? (side === 'front' ? [1, shelves / 2] : [shelves / 2 + 1, shelves]) : [1, shelves]
    const many = own[1] - own[0] + 1
    for (let cell = 1; cell <= long; cell++) {
      const along = -long / 2 + cell - 0.5
      const boards: number[] = []
      for (let n = 1; n <= many; n++) if (many < long || access === 'tutti' || Math.ceil(((2 * n - 1) * long) / (2 * many)) === cell) boards.push(own[0] + n - 1)
      list.push({ boards, ...{ front: { x: along, z: depth / 2 + 0.5 }, back: { x: -along, z: -depth / 2 - 0.5 }, left: { x: -width / 2 - 0.5, z: along }, right: { x: width / 2 + 0.5, z: -along } }[side]! })
    }
  }
  return list
}

/** Un arredo da pavimento che si usa solo da lì: dal fronte, o da due lati. */
const usedFrom = (row: Row, from: string): boolean => {
  const sides = [row.accesso_clienti, row.accesso_addetti]
  return row.posa === 'pavimento' && sides.includes(from) && sides.every((side) => side === from || side === 'nessuno')
}
/** Gli arredi che si mettono in fila, uno accanto all'altro: due vicini si toccano. Una cassa no, sta da sola. */
export const standsInRow = (row: Row): boolean => usedFrom(row, 'fronte') || usedFrom(row, 'due-lati')

/** Quanto restano dentro il filo, a terra, i fianchi di un arredo: lo si taglia a 1 cm dal pavimento e si guarda ogni fetta di 1 cm, dal
 *  davanti al dietro. Contano solo le fette in mezzo a un pezzo: alle due estremità ci sono gli smussi. */
export function gapAtFloor(shape: Shape, width: number, depth: number): number {
  const at = 10 * MM, slice = 10 * MM, last = depth / 2 / slice, slices = new Map<number, [low: number, high: number]>()
  for (let i = 0; i < shape.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(shape, shape.index[i + k]))
    const cut = [[a, b], [b, c], [c, a]].flatMap(([p, q]) => {
      if ((p[1] < at) === (q[1] < at)) return []
      const t = (at - p[1]) / (q[1] - p[1])
      return [[p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t]]
    }).sort(([, z], [, other]) => z - other)
    if (cut.length < 2) continue
    const [[x0, z0], [x1, z1]] = cut
    // un vertice rovinato può stare a chilometri: si guarda solo dentro le caselle
    for (let k = Math.max(-last, Math.ceil(z0 / slice - 0.5)); k < last && (k + 0.5) * slice <= z1; k++) {
      const x = z1 > z0 ? x0 + ((x1 - x0) * ((k + 0.5) * slice - z0)) / (z1 - z0) : x0
      const [low, high] = slices.get(k) ?? [Infinity, -Infinity]
      slices.set(k, [Math.min(low, x), Math.max(high, x)])
    }
  }
  const inside = [...slices].filter(([k]) => slices.has(k - 1) && slices.has(k + 1))
  return Math.max(0, ...inside.map(([, [low, high]]) => width / 2 - Math.min(-low, high)))
}

export function checkFurniture(model: Model, row: Row, paints: PaintNames | null): Problem[] {
  const limit = furnitureLimit(row)
  const found = [...checkFile(model, row.codice, names.furniture), ...checkPair(model, model.shapes.get('near'), model.shapes.get('far'), limit, row.posa !== 'a-terra' && !isPainted(row)), ...unusedZones(model)]
  const want = (ok: boolean, rule: string, text: string) => { if (!ok) found.push({ rule, text }) }
  const [width, depth, height] = [Number(row.largo), Number(row.profondo), Number(row.alto)]
  want(model.cells?.[0] === width && model.cells?.[1] === depth, 'M4', `le caselle scritte nel file sono ${model.cells?.join(' × ')}, nel catalogo ${width} × ${depth}`)

  const near = model.shapes.get('near')
  if (!near) return found
  const { low, high } = bounds(near)
  want(Math.abs(high[1] - low[1] - height) <= 0.05, 'M1', `è alto ${round(high[1] - low[1])} m, nel catalogo ${height}`)
  if (row.posa === 'soffitto') want(Math.abs(high[1]) <= 3 * MM, 'M2', `non tocca il soffitto: il punto più alto è a ${round(high[1])} m`)
  else if (row.posa === 'parete') want(Math.abs(low[2]) <= 3 * MM, 'M2', `non tocca il muro: il dietro è a ${round(low[2])} m`)
  else if (isPainted(row)) want(low[1] >= 2 * MM && high[1] <= 8 * MM, 'M2', `sta fra ${round(low[1] * 1000)} e ${round(high[1] * 1000)} mm sopra il terreno, dev'essere fra 2 e 8: più in basso sfarfalla, più in alto copre i segni del gioco`)
  else want(Math.abs(low[1]) <= 3 * MM, 'M2', `non appoggia: il punto più basso è a ${round(low[1])} m`)
  want(Math.max(-low[0], high[0]) <= width / 2 + MM, 'M4', `esce di lato dalle sue caselle: ${round(Math.max(-low[0], high[0]))} m su ${width / 2}`)
  // la faccia di un muro esterno sta sulla linea fra le caselle: chi si usa solo da davanti arriva lì, e la tocca
  if (usedFrom(row, 'fronte')) want(Math.abs(depth / 2 + low[2]) <= 3 * MM, 'M23', `il dietro è a ${centimetres(depth / 2 + low[2])} dal filo della casella: contro un muro si vedrebbe il pavimento in mezzo`)
  if (standsInRow(row)) {
    const beside = width / 2 - Math.min(-low[0], high[0])
    want(beside <= 3 * MM, 'M23', `un fianco è a ${centimetres(beside)} dal filo della casella: fra due vicini si vedrebbe il muro`)
    for (const [detail, shape] of model.shapes) if (shape && beside <= 3 * MM) {
      const gap = gapAtFloor(shape, width, depth)
      want(gap <= 3 * MM, 'M23', `${detail}: a terra un fianco è a ${centimetres(gap)} dal filo della casella: fra due vicini si vedrebbe il pavimento`)
    }
  }
  if (row.posa === 'parete') want(high[2] <= 0.25 + MM, 'M4', `sporge ${centimetres(high[2])} dal muro, il massimo è 25`)
  else want(Math.max(-low[2], high[2]) <= depth / 2 + MM, 'M4', `esce davanti o dietro dalle sue caselle: ${round(Math.max(-low[2], high[2]))} m su ${depth / 2}`)

  if (paints) {
    const should = row.parti_colorabili.split(',').filter(Boolean).map((name) => paints[name]?.name ?? `«${name}» senza nome`).sort()
    const are = model.zones.filter((z) => z.paint).map((z) => z.name).sort()
    want(should.join() === are.join(), 'M8', `si dipingono ${are.join(', ') || 'nessuna'}, nel catalogo ${should.join(', ') || 'nessuna'}`)
  }
  found.push(...checkParts(model, row), ...checkBoards(model, row), ...checkPlaces(model, row), ...checkTexts(model), ...(isCheckout(row) ? checkCheckout(model, row) : []))
  return found
}

function checkParts(model: Model, row: Row): Problem[] {
  const found: Problem[] = []
  const pivots = model.points.filter((p) => p.name.startsWith('pivot_'))
  const shelves = Number(row.ripiani || 0)
  if (pivots.length > 4) found.push({ rule: 'M11', text: `ha ${pivots.length} parti mobili, il massimo è 4` })
  for (const p of pivots) {
    const kind = p.data.kind
    if (kind !== 'turn' && kind !== 'slide' && !(kind === 'rise' && row.codice === '135')) found.push({ rule: 'M11', text: `${p.name} si muove in un modo non previsto: ${String(kind)}` })
    if (typeof p.data.amount !== 'number' || p.data.amount === 0) found.push({ rule: 'M11', text: `${p.name} non dice di quanto si muove` })
    if (!Array.isArray(p.data.boards) || p.data.boards.some((b) => typeof b !== 'number' || b < 1 || b > shelves)) found.push({ rule: 'M11', text: `${p.name} chiude ripiani che non ci sono` })
  }
  for (const [name, shape] of model.shapes) {
    const parts = new Set<number>()
    for (let i = 1; i < shape.data.length; i += 4) parts.add(shape.data[i])
    const wrong = [...parts].filter((p) => p !== 0 && !pivots.some((pivot) => pivot.name === `pivot_${p}`))
    if (wrong.length) found.push({ rule: 'M11', text: `${name}: la parte mobile ${wrong.join(', ')} non ha un perno` })
    const still = pivots.filter((p) => !parts.has(Number(p.name.slice(6))))
    if (still.length) found.push({ rule: 'M11', text: `${name}: ${still.map((p) => p.name).join(', ')} non muove niente` })
  }
  return found
}

const isBoard = (p: Point) => p.name.startsWith('board_')
/** Quanto occupa la pila intera delle buste di una cassa (AS-149): larga, profonda, alta. */
const BAGS: Vec3 = [0.32, 0.2, 0.3]
/** Di quanto può pendere un ripiano, in gradi: di meno non si vede, di più la merce cadrebbe. */
const LEAN = [8, 30] as const
/** Dove può stare un gancio da cui prendono i clienti, in metri da terra: il pezzo pende più in basso, e la mano lo prende lì. */
const HOOK = [0.4, 1.7] as const
/** Fra un gancio e l'altro: di più, e un pezzo stretto penderebbe dal niente. */
const BETWEEN_HOOKS = 0.12
/** Negli scaffali del magazzino ci sono colli (modelli.md, 7): il più alto, e due medi affiancati con l'aria in mezzo. */
const TALLEST_CRATE = 0.38, TWO_CRATES = 0.9
function checkBoards(model: Model, row: Row): Problem[] {
  const found: Problem[] = []
  const want = (ok: boolean, rule: string, text: string) => { if (!ok) found.push({ rule, text }) }
  const boards = model.points.filter(isBoard)
  const shelves = Number(row.ripiani || 0)
  const numbers = [...new Set(boards.map((p) => Number(p.name.split('_')[1])))].sort((a, b) => a - b)
  want(numbers.length === shelves && numbers.every((n, i) => n === i + 1), 'M12', `i ripiani sono ${numbers.join(', ') || 'nessuno'}, nel catalogo ${shelves}`)
  const priced = (n: number) => model.points.some((p) => p.name === `price_${n}`), bags = isCheckout(row)
  for (const n of numbers) want(priced(n) !== bags, 'M12', bags ? `il ripiano ${n} è delle buste: non ha un cartellino` : `il ripiano ${n} non ha il cartellino`)

  const near = model.shapes.get('near')
  const rack = row.kit === 'kit-warehouse-rack'
  const free = bags ? BAGS[2] : rack ? TALLEST_CRATE : Number(words(row).get('luce') ?? 0) / 100
  const [width, depth] = [Number(row.largo), Math.max(1, Number(row.profondo))]
  for (const p of boards) {
    const [w, d, h] = (p.data.size as number[] | undefined) ?? [0, 0, 0]
    want(w > 0 && d > 0 && h > 0, 'M12', `${p.name} non ha le misure`)
    if (bags) want(w >= BAGS[0] && d >= BAGS[1], 'M12', `${p.name} è ${centimetres(w)} × ${centimetres(d)}: un mazzetto di buste è ${centimetres(BAGS[0])} × ${centimetres(BAGS[1])}`)
    if (rack) want(w >= TWO_CRATES - MM, 'M12', `${p.name} è largo ${centimetres(w)}: due colli medi affiancati ne vogliono ${centimetres(TWO_CRATES)}`)
    const lean = Number(p.data.lean ?? 0), a = (lean * Math.PI) / 180, side = p.data.back ? -1 : 1, hang = p.data.hang === true
    want(lean === 0 || (lean >= LEAN[0] && lean <= LEAN[1]), 'M12', `${p.name} pende di ${lean} gradi: si può da ${LEAN[0]} a ${LEAN[1]}, verso chi compra`)
    want(!(lean && hang), 'M12', `${p.name} non può essere un ripiano inclinato e un gancio insieme`)
    const long = d * Math.cos(a)
    want(Math.abs(p.at[0]) + w / 2 <= width / 2 + MM && Math.abs(p.at[2]) + long / 2 <= depth / 2 + MM, 'M12', `${p.name} esce dall'ingombro`)
    // una fila di ganci più bassa ha sotto meno aria: i pezzi alti pendono da quella sopra, e le passano davanti
    const lower = hang && boards.some((other) => other.name.split('_')[1] === p.name.split('_')[1] && other.at[1] > p.at[1] + MM)
    want(h >= (lower ? 0.12 : Math.max(free, free ? 0 : 0.12)) - MM, 'M12', `${p.name} ha ${centimetres(h)} liberi sopra, ne servono ${centimetres(free || 0.12)}`)
    if (row.accesso_clienti !== 'nessuno') {
      const [low, high] = hang ? HOOK : [0.1, 1.5]
      want(p.at[1] >= low - MM && p.at[1] <= high + MM, 'M12', `${p.name} sta a ${centimetres(p.at[1])} da terra, i clienti arrivano da ${low * 100} a ${high * 100}`)
      const inside = depth / 2 - (side * p.at[2] + long / 2)
      want(inside >= 0.05 - MM && inside <= 0.22 + MM, 'M12', `il bordo davanti di ${p.name} è ${centimetres(inside)} dentro il filo, dev'essere fra 5 e 22`)
    }
    if (!near) continue
    if (hang) { found.push(...checkHooks(near, p, boards)); continue }
    // l'asse è davvero lì, e sopra è davvero libera: due raggi in nove punti, di traverso all'asse se pende
    const up: Vec3 = [0, Math.cos(a), side * Math.sin(a)], ahead: Vec3 = [0, -Math.sin(a), side * Math.cos(a)]
    const at = (x: number, along: number, over: number) => [0, 1, 2].map((k) => p.at[k] + (k === 0 ? x : 0) + ahead[k] * along + up[k] * over) as unknown as Vec3
    if (lean) {
      const stop = [-0.4, 0, 0.4].map((x) => firstHit(near, at(w * x, d / 2 - 0.02, 0.02), ahead)?.distance ?? Infinity)
      want(Math.max(...stop) <= 0.06, 'M12', `${p.name} pende, e davanti non ha una sponda che ferma la merce`)
    }
    for (const [fx, fz] of [[0, 0], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4], [0, -0.45], [0, 0.45], [-0.45, 0], [0.45, 0]]) {
      const from = at(w * fx, d * fz, h / 2)
      const below = firstHit(near, from, [0, -up[1], -up[2]])
      const above = firstHit(near, from, up)
      if (!below || Math.abs(below.distance - h / 2) > 0.004) { want(false, 'M12', `sotto ${p.name} non c'è un'asse a quella quota`); break }
      if (above && above.distance < h / 2 - 0.004) { want(false, 'M12', `sopra ${p.name} ci sono ${centimetres(h / 2 + above.distance)} liberi, non ${centimetres(h)}`); break }
    }
  }
  return found
}

/**
 * Una fila di ganci: il punto è il filo di sotto delle aste, e sotto pende la merce. Le aste ci sono davvero, abbastanza fitte e lunghe quanto lo
 * spazio; sotto non c'è niente, tranne la fila più bassa dello stesso ripiano.
 */
function checkHooks(near: Shape, p: Point, boards: readonly Point[]): Problem[] {
  const [w, d, h] = p.data.size as number[], step = 0.004, found: Problem[] = []
  for (const along of [-0.45, 0, 0.45]) {
    const rods: number[] = []
    for (let x = -w / 2; x <= w / 2; x += step) {
      const hit = firstHit(near, [p.at[0] + x, p.at[1] - 0.02, p.at[2] + d * along], [0, 1, 0])
      if (hit && Math.abs(hit.distance - 0.02) <= 0.004) rods.push(x)
    }
    const gaps = [-w / 2, ...rods, w / 2].map((x, i, all) => (i ? x - all[i - 1] : 0))
    if (!rods.length || Math.max(...gaps) > BETWEEN_HOOKS) { found.push({ rule: 'M12', text: `sopra ${p.name} non ci sono ganci a quella quota, o sono più larghi di ${centimetres(BETWEEN_HOOKS)}` }); break }
  }
  const rows = boards.filter((other) => other.name.split('_')[1] === p.name.split('_')[1]).map((other) => other.at[1])
  for (const [fx, fz] of [[0, 0], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
    let from = p.at[1] - 0.002
    const end = p.at[1] - h + 0.004
    for (let hit; from > end && (hit = firstHit(near, [p.at[0] + w * fx, from, p.at[2] + d * fz], [0, -1, 0])); ) {
      const y = from - hit.distance
      if (y <= end) break
      if (!rows.some((row) => y > row - 0.01 && y < row + 0.06)) { found.push({ rule: 'M12', text: `sotto ${p.name} ci sono ${centimetres(p.at[1] - y)} liberi, non ${centimetres(h)}` }); return found }
      from = y - 0.0005
    }
  }
  return found
}

function checkPlaces(model: Model, row: Row): Problem[] {
  const found: Problem[] = []
  for (const [name, column] of [['take', 'accesso_clienti'], ['staff', 'accesso_addetti']] as const) {
    const should = places(row, row[column]).map((place) => (name === 'take' && isCheckout(row) ? { ...place, boards: [] } : place))
    const are = model.points.filter((p) => p.name.startsWith(`${name}_`))
    const rule = name === 'take' && row.accesso_clienti === 'fronte' && are.some((p) => p.at[2] < 0) ? 'M3' : 'M14'
    if (are.length !== should.length) { found.push({ rule: 'M14', text: `i posti ${name} sono ${are.length}, dovrebbero essere ${should.length}` }); continue }
    should.forEach((place, i) => {
      const p = are.find((q) => q.name === `${name}_${i + 1}`)
      if (!p) { found.push({ rule: 'M14', text: `manca ${name}_${i + 1}` }); return }
      if (Math.hypot(p.at[0] - place.x, p.at[2] - place.z) > MM || Math.abs(p.at[1]) > MM) found.push({ rule, text: `${p.name} è in (${round(p.at[0])}, ${round(p.at[2])}), dev'essere in (${place.x}, ${place.z})` })
      const boards = Array.isArray(p.data.boards) ? (p.data.boards as number[]) : []
      if (boards.join() !== place.boards.join()) found.push({ rule: 'M14', text: `da ${p.name} si usano i ripiani ${boards.join(', ') || 'nessuno'}, per PA-124 ${place.boards.join(', ') || 'nessuno'}` })
    })
  }
  return found
}

/** M29: una scritta sta appoggiata a una faccia che la contiene tutta, da 1 a 5 millimetri più in fuori. `turn`: da che parte guarda, in gradi. */
function checkTexts(model: Model): Problem[] {
  const near = model.shapes.get('near')
  return model.points.filter(({ name }) => near && name.startsWith('text_')).flatMap(({ name, at, data }) => {
    const [w, h] = (data.size as number[] | undefined) ?? [0, 0], a = (Number(data.turn ?? 0) * Math.PI) / 180, [x, z] = [Math.sin(a), Math.cos(a)]
    if (!(w > 0 && h > 0)) return [{ rule: 'M29', text: `${name} non ha le misure` }]
    const fine = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => {
      const from: Vec3 = [at[0] + x * 0.02 + (z * i * w) / 2, at[1] + (j * h) / 2, at[2] + z * 0.02 - (x * i * w) / 2]
      const gap = (firstHit(near as Shape, from, [-x, 0, -z])?.distance ?? Infinity) - 0.02
      return gap >= MM / 2 && gap <= 5.5 * MM
    })
    return fine ? [] : [{ rule: 'M29', text: `${name} non è appoggiato a una faccia che lo contiene tutto` }]
  })
}

/** M29: di una cassa il gioco sa dove compare la spesa, dove si paga e dove va il suo numero. Ogni ripiano di buste è di una cassa. */
function checkCheckout(model: Model, row: Row): Problem[] {
  const found: Problem[] = [], near = model.shapes.get('near') as Shape, depth = Number(row.profondo)
  const want = (ok: boolean, text: string) => { if (!ok) found.push({ rule: 'M29', text }) }
  const get = (name: string) => model.points.find((p) => p.name === name)
  // dove arriva la mano di chi paga, da ognuno dei posti dei clienti: `pay` va 56 centimetri avanti e 12 a destra, a 88 da terra
  const hands = places(row, row.accesso_clienti).map(({ x, z }): Vec3 => {
    const [ax, az] = z > depth / 2 ? [0, -1] : z < -depth / 2 ? [0, 1] : [-Math.sign(x), 0]
    return [x + ax * 0.56 - az * 0.12, 0.88, z + az * 0.56 + ax * 0.12]
  })
  for (let n = 1; n <= Number(row.ripiani); n++) {
    const goods = get(`goods_${n}`), pay = get(`pay_${n}`), [w, d] = (goods?.data.size as number[] | undefined) ?? [0, 0]
    want(w >= 0.3 && d >= 0.25, `manca il posto della spesa goods_${n}, o è più piccolo di 30 × 25 cm`)
    for (const [i, j] of goods ? [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] : []) {
      const [x, y, z] = (goods as Point).at, from: Vec3 = [x + (i * w) / 2, y + 0.3, z + (j * d) / 2], below = firstHit(near, from, [0, -1, 0])
      if (!below || Math.abs(below.distance - 0.3) > 0.004) { want(false, `goods_${n} non è posato su un piano, o sopra non ha 30 cm liberi`); break }
    }
    want(!!pay && hands.some((hand) => Math.hypot(...minus(pay.at, hand)) <= 0.05), `pay_${n} manca, o la mano di chi paga non ci arriva`)
  }
  const turns = model.points.filter(({ name, data }) => name.startsWith('text_') && data.show === 'number').map(({ data }) => Number(data.turn ?? 0))
  want(turns.includes(0) && turns.includes(180), 'il numero della cassa non si legge da davanti e da dietro')
  return found
}

// ------------------------------------------------------------------------------------------- le confezioni
export function checkShape(model: Model, name: string, size: Vec3, limit: Limit): Problem[] {
  const found = [...checkFile(model, name, name.endsWith('--open') ? names.open : names.shape), ...checkPair(model, model.shapes.get('near'), model.shapes.get('far'), limit, false), ...unusedZones(model), ...checkLabels(model)]
  const near = model.shapes.get('near')
  if (!near) return found
  const { low, high } = bounds(near)
  if (Math.abs(low[1]) > 3 * MM) found.push({ rule: 'M2', text: `non appoggia: il punto più basso è a ${round(low[1])} m` })
  for (let k = 0; k < 3; k++) {
    const is = high[k] - low[k]
    if (Math.abs(is - size[k]) > Math.max(0.002, size[k] * 0.02)) found.push({ rule: 'M1', text: `lungo ${'xyz'[k]} misura ${centimetres(is)}, nel catalogo ${centimetres(size[k])}` })
    if (k !== 1 && Math.abs(high[k] + low[k]) > 0.004) found.push({ rule: 'M2', text: `non è centrata lungo ${'xyz'[k]}` })
  }
  return found
}
