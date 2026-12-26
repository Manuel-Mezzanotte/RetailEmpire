// Dove sta ogni pezzo su un ripiano (docs/tecnica/negozio-3d.md, 4.2). Le regole dicono solo «ripiano 3: 23 bottiglie su 24»: il resto
// lo decide la vista, sempre nello stesso modo: i pezzi in sala, i colli in magazzino, la pila delle buste alla cassa. Calcolo puro.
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
}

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
  const layers = high > board.clear + 1e-6 ? 0 : piece.stacks ? Math.max(1, Math.floor(Math.min(board.clear, pile) / high + 1e-6)) : 1
  return { columns: along(board.width, piece.width), layers, lines: along(board.depth, piece.depth) }
}

/** Un posto, detto con l'asse, la fila dal davanti, lo strato dal basso e quanto è di lato. */
interface At { readonly board: number; readonly line: number; readonly layer: number; readonly x: number }
/**
 * I posti di più assi, colonne sul davanti e file dietro. `columns`: quante colonne si usano su ognuna. `first`: che cosa conta, un numero
 * dopo l'altro, per decidere quale posto si riempie prima; quello che viene per ultimo si vuota per primo.
 */
function spotsOn(boards: readonly Board[], fits: readonly Fit[], columns: readonly number[], piece: Piece, scale: number, first: (at: At) => readonly number[], most: number): Shelving {
  const spots: { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly order: readonly number[] }[] = []
  const wide = piece.width * scale, deep = piece.depth * scale, high = piece.height * scale
  const crooked = Math.min(CROOKED, ROOM / (Math.max(wide, deep) / 2))
  boards.forEach((board, i) => {
    const front = board.back ? -1 : 1, { layers, lines } = fits[i]
    for (let column = 0; column < columns[i]; column++) {
      const x = board.x + front * ((column + 0.5) / columns[i] - 0.5) * board.width
      for (let place = 0; place < layers * lines; place++) {
        const layer = place % layers, line = Math.floor(place / layers)
        const z = board.z + front * (board.depth / 2 - deep / 2 - line * (deep + GAP))
        spots.push({ x, y: board.y + layer * high, z, turn: (board.back ? Math.PI : 0) + shake(spots.length) * crooked, order: first({ board: i, line, layer, x }) })
      }
    }
  })
  spots.sort((a, b) => {
    const differs = a.order.findIndex((value, k) => Math.abs(value - b.order[k]) > 1e-9)
    return differs < 0 ? 0 : a.order[differs] - b.order[differs]
  })
  const count = Math.min(spots.length, most), flat = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) flat.set([spots[i].x, spots[i].y, spots[i].z, spots[i].turn], i * 4)
  return { scale, spots: flat, count }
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

/** Quanti mazzetti ha la pila delle buste di una cassa, quando è piena (AS-149). */
export const BUNDLES = 10
/** La pila delle buste: una sola, in mezzo alla sua asse, grande quanto ci sta. Cala dall'alto. */
export function pileUp(boards: readonly Board[], piece: Omit<Piece, 'stacks'>): Shelving {
  if (!boards.length) return NOTHING
  const [{ x, y, z, width, depth, clear, back }] = boards
  // anche storto, un mazzetto non esce dalla sua asse
  const across = (one: number, other: number): number => one * Math.cos(CROOKED) + other * Math.sin(CROOKED)
  const scale = Math.min(BIGGEST, width / across(piece.width, piece.depth), depth / across(piece.depth, piece.width), clear / (piece.height * BUNDLES))
  const spots = new Float32Array(BUNDLES * 4)
  for (let i = 0; i < BUNDLES; i++) spots.set([x, y + i * piece.height * scale, z, (back ? Math.PI : 0) + shake(i) * CROOKED], i * 4)
  return { scale, spots, count: BUNDLES }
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
