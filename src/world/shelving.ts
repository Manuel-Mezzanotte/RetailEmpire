// Dove sta ogni pezzo su un ripiano (docs/tecnica/negozio-3d.md, 4.2). Le regole dicono solo «ripiano 3: 23 bottiglie su 24»: il resto
// lo decide la vista, sempre nello stesso modo: i pezzi in sala, i colli in magazzino, la pila delle buste alla cassa. Calcolo puro.
import type { FreshLay } from '../shared/models'
import type { Board } from './model'

/** Un pezzo: le misure vere, in metri, e se un altro gli può stare sopra. */
export interface Piece { readonly width: number; readonly depth: number; readonly height: number; readonly stacks: boolean }

/** I posti di un ripiano, visti dall'arredo: per ogni pezzo x, y, z del centro della base e di quanto è girato. */
export interface Shelving {
  /** Di quanto si ingrandisce ogni pezzo. */
  readonly scale: number
  /** Quattro numeri a pezzo. Il primo è l'ultimo a sparire: con cinque pezzi si disegnano i primi cinque. */
  readonly spots: Float32Array
  readonly count: number
  /** L'asse di ogni pezzo: dice di quanto pende, e fin dove arriva la mano. Chi sta per terra non ne ha. */
  readonly on?: readonly Board[]
}

/** Un posto detto su un'asse, di lato, in alto e in avanti, com'è nell'arredo: prima si inclina l'asse, poi la si gira se guarda dietro. */
export function onBoard({ x, y, z, back, lean = 0 }: Board, across: number, up: number, ahead: number): readonly [x: number, y: number, z: number] {
  const front = back ? -1 : 1, cos = Math.cos(lean), sin = Math.sin(lean)
  return [x + front * across, y + up * cos - ahead * sin, z + front * (ahead * cos + up * sin)]
}
/** Il contrario: dove sta, su quell'asse, un punto dell'arredo. */
export function offBoard({ x, y, z, back, lean = 0 }: Board, atX: number, atY: number, atZ: number): readonly [across: number, up: number, ahead: number] {
  const front = back ? -1 : 1, cos = Math.cos(lean), sin = Math.sin(lean), high = atY - y, out = front * (atZ - z)
  return [front * (atX - x), high * cos + out * sin, out * cos - high * sin]
}
/** Di quanto pende un'asse, nelle misure dell'arredo: con il segno meno se guarda dietro. */
export const leanOf = ({ lean = 0, back }: Board): number => (back ? -lean : lean)

/** Quanti pezzi si disegnano al massimo su un ripiano, l'aria fra l'uno e l'altro, fin dove si impilano, e quanto si ingrandiscono. */
const MOST = 40, GAP = 0.02, PILE = 0.6, BIGGEST = 2
/** L'asse più comoda, in metri da terra. */
const HANDY = 1
/** Un po' di disordine: di quanto si gira un pezzo, in radianti, senza mai toccare quello accanto. */
const CROOKED = 0.07, ROOM = GAP / 3

/** Quanti pezzi stanno su un'asse: in larghezza, uno sopra l'altro, in profondità. */
interface Fit { readonly columns: number; readonly layers: number; readonly lines: number }
/** `pile`: fin dove si impilano, in metri. */
function fitsOn(board: Board, piece: Piece, scale: number, pile = PILE): Fit {
  const along = (space: number, size: number): number => Math.floor((space + GAP) / (size * scale + GAP) + 1e-6)
  const high = piece.height * scale
  const layers = high > board.clear + 1e-6 ? 0 : piece.stacks && !board.hang ? Math.max(1, Math.floor(Math.min(board.clear, pile) / high + 1e-6)) : 1
  return { columns: along(board.width, piece.width), layers, lines: along(board.depth, piece.depth) }
}

/** Un posto, detto con l'asse, la fila dal davanti, lo strato dal basso e quanto è di lato. */
interface At { readonly board: number; readonly line: number; readonly layer: number; readonly x: number }
/**
 * I posti di più assi, colonne sul davanti e file dietro. `columns`: quante colonne si usano su ognuna. `first`: che cosa conta, un numero
 * dopo l'altro, per decidere quale posto si riempie prima; quello che viene per ultimo si vuota per primo.
 */
function spotsOn(boards: readonly Board[], fits: readonly Fit[], columns: readonly number[], piece: Piece, scale: number, first: (at: At) => readonly number[], most: number): Shelving {
  const spots: { readonly at: readonly number[]; readonly board: Board; readonly order: readonly number[] }[] = []
  const wide = piece.width * scale, deep = piece.depth * scale, high = piece.height * scale
  const crooked = Math.min(CROOKED, ROOM / (Math.max(wide, deep) / 2))
  boards.forEach((board, i) => {
    const { layers, lines } = fits[i]
    for (let column = 0; column < columns[i]; column++) {
      for (let place = 0; place < layers * lines; place++) {
        const layer = place % layers, line = Math.floor(place / layers)
        // appeso, la sua cima sta all'altezza dei ganci
        const [x, y, z] = onBoard(board, ((column + 0.5) / columns[i] - 0.5) * board.width, board.hang ? -high : layer * high, board.depth / 2 - deep / 2 - line * (deep + GAP))
        spots.push({ at: [x, y, z, (board.back ? Math.PI : 0) + shake(spots.length) * crooked], board, order: first({ board: i, line, layer, x }) })
      }
    }
  })
  spots.sort((a, b) => {
    const differs = a.order.findIndex((value, k) => Math.abs(value - b.order[k]) > 1e-9)
    return differs < 0 ? 0 : a.order[differs] - b.order[differs]
  })
  const count = Math.min(spots.length, most), flat = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) flat.set(spots[i].at, i * 4)
  return { scale, spots: flat, count, on: spots.slice(0, count).map(({ board }) => board) }
}
const NOTHING: Shelving = { scale: 1, spots: new Float32Array(0), count: 0 }

/**
 * `capacity`: quanti pezzi tiene il ripiano. `handX`: dove arriva la mano di chi prende, lungo il fronte.
 * Se la capienza passa i 40, o a grandezza vera non ci stanno tutti, quelli disegnati rappresentano anche gli altri.
 */
export function shelve(boards: readonly Board[], piece: Piece, capacity: number, handX = 0): Shelving {
  const wanted = Math.min(capacity, MOST)
  if (!boards.length || wanted <= 0) return NOTHING
  // le assi più comode per prime
  const handy = boards.toSorted((a, b) => Math.abs(a.y - HANDY) - Math.abs(b.y - HANDY))
  const scale = sizeFor(handy, piece, wanted), fits = handy.map((board) => fitsOn(board, piece, scale))
  // se i pezzi non bastano nemmeno per il davanti, le colonne si dividono fra le assi e si allargano
  const columns = fits.map(() => 0)
  for (let placed = 0, added = true; added && placed < wanted;) {
    added = false
    fits.forEach((fit, i) => { if (fit.layers && fit.lines && columns[i] < fit.columns && placed < wanted) { columns[i]++; placed++; added = true } })
  }
  return spotsOn(handy, fits, columns, piece, scale, ({ board, line, layer, x }) => [line, layer, board, Math.abs(x - handX)], wanted)
}

/**
 * I colli di un modulo del magazzino (docs/tecnica/modelli.md, 7), uno per uno. Una scatola non si ingrandisce mai: è la stessa che si porta
 * in mano. Se non ci stanno tutte si rimpiccioliscono insieme, quanto basta. Si riempie prima l'asse più alta, dal davanti: il gioco si
 * guarda dall'alto, e uno scaffale pieno deve sembrare pieno.
 */
export function shelveCrates(boards: readonly Board[], crate: Omit<Piece, 'stacks'>, capacity: number, handX = 0): Shelving {
  const wanted = Math.min(capacity, MOST), piece = { ...crate, stacks: true }, fromTop = boards.toSorted((a, b) => b.y - a.y)
  const fitting = (scale: number): Fit[] => fromTop.map((board) => fitsOn(board, piece, scale, Infinity))
  const scale = [1, ...sizesIn(boards, piece, wanted, 0, 1, Infinity).sort((a, b) => b - a)].find((size) => fitting(size).reduce((sum, { columns, layers, lines }) => sum + columns * layers * lines, 0) >= wanted)
  if (!boards.length || wanted <= 0 || !scale) return NOTHING
  const fits = fitting(scale)
  return spotsOn(fromTop, fits, fits.map(({ columns }) => Math.min(columns, wanted)), piece, scale, ({ board, line, layer, x }) => [board, line, layer, Math.abs(x - handX)], wanted)
}

/** Nel mucchio: quanta parte dei pezzi sta sotto, al massimo. */
const BELOW = 0.7
/** Di quanto si ingrandiscono i freschi, al massimo, e a che passi si cerca. */
const PLUMP = 1.6, STEP = 0.02
/** A tegole: quanto resta scoperto di ogni pezzo, e quanto sta più su chi è posato sopra. Parti della sua profondità e della sua altezza. */
const COVER = 0.56, RISE = 0.7
/** A strati: l'aria fra un cestino e l'altro. */
const AIR = 0.006
type Fresh = Omit<Piece, 'stacks'>
/** Lo strato di sotto: colonne, file e passi, da centro a centro. `shifted`: ogni fila sta nei vuoti di quella davanti. `even`: le file hanno tutte lo stesso numero di pezzi. */
interface Bed { readonly board: Board; readonly columns: number; readonly lines: number; readonly shifted: boolean; readonly even: boolean; readonly across: number; readonly along: number }
function bedOn(board: Board, piece: Fresh, scale: number, lay: FreshLay): Bed {
  const wide = piece.width * scale, deep = piece.depth * scale, air = lay === 'layers' ? AIR : 0, columns = Math.floor((board.width + air) / (wide + air) + 1e-6)
  if (columns < 1 || deep > board.depth + 1e-6 || piece.height * scale > board.clear + 1e-6) return { board, columns: 0, lines: 0, shifted: false, even: true, across: 0, along: 0 }
  // se avanza mezzo posto le file sfalsate sono intere; se no una sì e una no perde un pezzo, e con poche colonne si vedrebbe il buco
  const roomy = lay === 'heap' && columns > 1 && board.width >= (columns + 0.5) * wide - 1e-6, shifted = roomy || (lay === 'heap' && columns > 3)
  const step = lay === 'layers' ? deep + AIR : deep * (lay === 'tiles' ? COVER : shifted ? Math.sqrt(0.75) : 1)
  const lines = 1 + Math.floor((board.depth - deep) / step + 1e-6), even = !shifted || (roomy && lines > 1)
  const across = lay === 'layers' ? wide + AIR : columns > 1 ? (board.width - wide) / (columns - (shifted && even ? 0.5 : 1)) : 0
  return { board, columns, lines, shifted, even, across, along: lines > 1 ? (board.depth - deep) / (lines - 1) : 0 }
}
/** Quanti pezzi stanno nello strato di sotto. */
const inBed = ({ columns, lines, even }: Bed): number => columns * lines - (even ? 0 : Math.floor(lines / 2))

/**
 * I freschi: a mucchio, a tegole o a strati (AS-146). Quanti pezzi sono lo dice la stessa regola di `shelve`: qui cambia solo come stanno.
 * Nessuno si sposta mai: prima spariscono quelli in cima, poi le file dietro.
 */
export function heapUp(boards: readonly Board[], piece: Fresh, capacity: number, handX = 0, lay: FreshLay = 'heap'): Shelving {
  const wanted = Math.min(capacity, MOST)
  if (!boards.length || wanted <= 0) return NOTHING
  // a un gancio si appende un pezzo alla volta: lì niente mucchi
  if (boards.some(({ hang }) => hang)) return shelve(boards, { ...piece, stacks: false }, capacity, handX)
  const handy = boards.toSorted((a, b) => Math.abs(a.y - HANDY) - Math.abs(b.y - HANDY))
  let chosen: { readonly scale: number; readonly beds: readonly Bed[] } | undefined, best = 0
  for (let step = 0; step <= Math.round((PLUMP - 1) / STEP); step++) {
    const scale = 1 + step * STEP, beds = handy.map((board) => bedOn(board, piece, scale, lay)), below = beds.reduce((sum, bed) => sum + inBed(bed), 0)
    if (!below) continue
    // prima di tutto si devono vedere tutti; poi nel mucchio sotto non più di sette su dieci, così sopra c'è qualcosa, e a strati meno strati
    // che si può; poi il fondo coperto il più possibile
    const all = Math.min(wanted, beds.reduce((sum, bed) => sum + freshOn(bed, piece, scale, lay).length, 0))
    const shape = lay === 'heap' ? Number(below <= wanted * BELOW) : lay === 'layers' ? -Math.ceil(wanted / below) : 0
    const good = all * 1e6 + shape * 1e4 + Math.min(below, wanted) * scale * scale
    if (good > best * (1 + 1e-9)) { chosen = { scale, beds }; best = good }
  }
  if (!chosen) return shelve(boards, { ...piece, stacks: false }, capacity, handX)
  const { scale, beds } = chosen
  // sotto si riempie dal davanti, vicino alla mano; sopra dal mezzo, o dal fondo se sono strati: così quelli di sotto si vedono
  const spots = beds.flatMap((bed, i) => freshOn(bed, piece, scale, lay).map((spot) => ({ ...spot, order: !spot.layer ? [0, spot.line, i, Math.abs(spot.x - handX)] : lay === 'layers' ? [spot.layer, -spot.line, i, Math.abs(spot.x - handX)] : [spot.layer, spot.far, i] })))
  spots.sort((a, b) => a.order.reduce((found, value, k) => found || (Math.abs(value - b.order[k]) > 1e-9 ? value - b.order[k] : 0), 0))
  const count = Math.min(spots.length, wanted), flat = new Float32Array(count * 4)
  const around = piece.width === piece.depth ? Math.PI : lay === 'layers' ? Math.min(CROOKED, AIR / (Math.max(piece.width, piece.depth) * scale)) : CROOKED
  for (let i = 0; i < count; i++) flat.set([spots[i].x, spots[i].y, spots[i].z, (spots[i].back ? Math.PI : 0) + shake(i) * around], i * 4)
  return { scale, spots: flat, count, on: spots.slice(0, count).map(({ board }) => board) }
}

interface InHeap { readonly x: number; readonly y: number; readonly z: number; readonly back: boolean; readonly board: Board; readonly layer: number; readonly line: number; readonly far: number }
/**
 * I posti di un'asse. A strati, uno sopra l'altro quanti ce ne stanno. Se no tre strati al massimo: il secondo sta nei vuoti del primo, alto
 * quanto basta per posarci; il terzo sopra i pezzi del primo.
 */
function freshOn({ board, columns, lines, shifted, even, across, along }: Bed, piece: Fresh, scale: number, lay: FreshLay): InHeap[] {
  const wide = piece.width * scale, deep = piece.depth * scale, high = piece.height * scale, out: InHeap[] = []
  const a = across / wide, b = along / deep || 1
  // in unità di un pezzo: quanto più in là della sua fila sta un vuoto, e quanto è lontano dai pezzi che ha intorno
  const into = shifted ? (b * b - (a * a) / 4) / (2 * b) : b / 2, apart = shifted ? Math.hypot(into, a / 2) : into
  const rise = high * (lay === 'layers' ? 1 : lay === 'tiles' ? RISE : Math.max(0.3, Math.sqrt(Math.max(0, 1 - apart * apart))))
  const put = (layer: number, line: number, column: number, half: number): void => {
    const x = (shifted && even ? wide / 2 - board.width / 2 : (-(columns - 1) / 2) * across) + (column + half) * across
    const z = board.depth / 2 - deep / 2 - (line * along + (layer === 1 && lay !== 'layers' ? into * deep : 0)), [atX, atY, atZ] = onBoard(board, x, layer * rise, z)
    out.push({ x: atX, y: atY, z: atZ, back: Boolean(board.back), board, layer, line, far: Math.hypot(x, z) })
  }
  for (let line = 0; line < lines; line++) {
    const odd = shifted && line % 2 === 1 ? 0.5 : 0, here = columns - (odd && !even ? 1 : 0)
    for (let column = 0; column < here; column++) put(0, line, column, odd)
    if (lay === 'layers') {
      for (let layer = 1; (layer + 1) * high <= board.clear + 1e-6; layer++) for (let column = 0; column < here; column++) put(layer, line, column, 0)
      continue
    }
    if (line < lines - 1 && rise + high <= board.clear + 1e-6) for (let column = 0; column < (shifted ? here - 1 : here); column++) put(1, line, column, shifted ? odd + 0.5 : 0)
    if (line > 0 && line < lines - 1 && 2 * rise + high <= board.clear + 1e-6) for (let column = shifted ? 1 : 0; column < here - (shifted ? 1 : 0); column++) put(2, line, column, odd)
  }
  return out
}

/** Quanti mazzetti ha la pila delle buste di una cassa, quando è piena (AS-149). */
export const BUNDLES = 10
/** La pila delle buste: una sola, in mezzo alla sua asse, grande quanto ci sta. Cala dall'alto. */
export function pileUp(boards: readonly Board[], piece: Omit<Piece, 'stacks'>): Shelving {
  if (!boards.length) return NOTHING
  const [board] = boards, { x, y, z, width, depth, clear, back } = board
  // anche storto, un mazzetto non esce dalla sua asse
  const across = (one: number, other: number): number => one * Math.cos(CROOKED) + other * Math.sin(CROOKED)
  const scale = Math.min(BIGGEST, width / across(piece.width, piece.depth), depth / across(piece.depth, piece.width), clear / (piece.height * BUNDLES))
  const spots = new Float32Array(BUNDLES * 4)
  for (let i = 0; i < BUNDLES; i++) spots.set([x, y + i * piece.height * scale, z, (back ? Math.PI : 0) + shake(i) * CROOKED], i * 4)
  return { scale, spots, count: BUNDLES, on: Array.from({ length: BUNDLES }, () => board) }
}

/**
 * Fra le grandezze con cui ci stanno tutti, quella che copre di più il davanti; a parità, la più grande. Il massimo cade sempre dove una
 * colonna, una pila o una fila in più entra appena: bastano quelle. Uno, almeno, si vede sempre, anche se il ripiano è stretto.
 */
function sizeFor(boards: readonly Board[], piece: Piece, wanted: number): number {
  let best = 1, most = 0
  for (const scale of [BIGGEST, ...sizesIn(boards, piece, wanted, 1, BIGGEST)].sort((a, b) => b - a)) {
    let front = 0, all = 0
    for (const board of boards) {
      const { columns, layers, lines } = fitsOn(board, piece, scale)
      if (lines) front += columns * layers
      all += columns * layers * lines
    }
    const covers = Math.min(front, wanted) * scale * scale
    if (all >= wanted && covers > most * 1.02) { best = scale; most = covers }
  }
  if (most || boards.some((board) => { const { columns, layers, lines } = fitsOn(board, piece, 1); return columns * layers * lines > 0 })) return best
  return Math.max(...boards.map(({ width, depth, clear }) => Math.min(width / piece.width, depth / piece.depth, clear / piece.height, 1)))
}

/** Le grandezze fra `least` e `most` a cui una colonna, una pila o una fila in più entra appena. */
function sizesIn(boards: readonly Board[], piece: Piece, wanted: number, least: number, most: number, pile = PILE): number[] {
  const sizes = new Set<number>()
  for (const { width, depth, clear } of boards) {
    for (let n = 1; n <= wanted; n++) for (const size of [((width + GAP) / n - GAP) / piece.width, ((depth + GAP) / n - GAP) / piece.depth, Math.min(clear, n > 1 ? pile : clear) / n / piece.height]) {
      if (size > least && size < most) sizes.add(size)
    }
  }
  return [...sizes]
}

/** Sempre lo stesso numero fra −1 e 1 per lo stesso posto. */
const shake = (i: number): number => ((i * 7919 + 31) % 97) / 48 - 1

/** Quanti pezzi si disegnano, sapendo quanti ce ne sono. Un ripiano sembra vuoto solo se lo è davvero. */
export function drawn(units: number, capacity: number, count: number): number {
  if (units <= 0) return 0
  return Math.min(count, capacity > count ? Math.max(1, Math.ceil((units * count) / capacity)) : units)
}
