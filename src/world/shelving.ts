// Dove sta ogni pezzo su un ripiano (docs/tecnica/negozio-3d.md, 4.2). Le regole dicono solo «ripiano 3: 23 bottiglie su 24»: il resto
// lo decide la vista, sempre nello stesso modo. Calcolo puro.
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

/** Quanti pezzi ingranditi `scale` volte stanno su un'asse: in larghezza, uno sopra l'altro, in profondità. */
function fitsOn(board: Board, piece: Piece, scale: number): { readonly columns: number; readonly layers: number; readonly lines: number } {
  const along = (space: number, size: number): number => Math.floor((space + GAP) / (size * scale + GAP) + 1e-6)
  const high = piece.height * scale
  const layers = high > board.clear + 1e-6 ? 0 : piece.stacks ? Math.max(1, Math.floor(Math.min(board.clear, PILE) / high + 1e-6)) : 1
  return { columns: along(board.width, piece.width), layers, lines: along(board.depth, piece.depth) }
}

/**
 * `capacity`: quanti pezzi tiene il ripiano. `handX`: dove arriva la mano di chi prende, lungo il fronte.
 * Se la capienza passa i 40, o a grandezza vera non ci stanno tutti, quelli disegnati rappresentano anche gli altri.
 */
export function shelve(boards: readonly Board[], piece: Piece, capacity: number, handX = 0): Shelving {
  const wanted = Math.min(capacity, MOST)
  if (!boards.length || wanted <= 0) return { scale: 1, spots: new Float32Array(0), count: 0 }
  const scale = sizeFor(boards, piece, wanted), fits = boards.map((board) => fitsOn(board, piece, scale))
  // le assi più comode per prime
  const handy = boards.map((_, i) => i).sort((a, b) => Math.abs(boards[a].y - HANDY) - Math.abs(boards[b].y - HANDY) || a - b)
  // se i pezzi non bastano nemmeno per il davanti, le colonne si dividono fra le assi e si allargano
  const columns = fits.map(() => 0)
  for (let placed = 0, added = true; added && placed < wanted;) {
    added = false
    for (const i of handy) if (fits[i].layers && fits[i].lines && columns[i] < fits[i].columns && placed < wanted) { columns[i]++; placed++; added = true }
  }

  const spots: { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly order: readonly number[] }[] = []
  const wide = piece.width * scale, deep = piece.depth * scale, high = piece.height * scale
  const crooked = Math.min(CROOKED, ROOM / (Math.max(wide, deep) / 2))
  handy.forEach((i, comfort) => {
    const board = boards[i], front = board.back ? -1 : 1, { layers, lines } = fits[i]
    for (let column = 0; column < columns[i]; column++) {
      const x = board.x + front * ((column + 0.5) / columns[i] - 0.5) * board.width
      for (let place = 0; place < layers * lines; place++) {
        const layer = place % layers, line = Math.floor(place / layers)
        const z = board.z + front * (board.depth / 2 - deep / 2 - line * (deep + GAP))
        spots.push({ x, y: board.y + layer * high, z, turn: (board.back ? Math.PI : 0) + shake(spots.length) * crooked, order: [line, layer, comfort, Math.abs(x - handX)] })
      }
    }
  })
  spots.sort((a, b) => {
    const differs = a.order.findIndex((value, k) => Math.abs(value - b.order[k]) > 1e-9)
    return differs < 0 ? 0 : a.order[differs] - b.order[differs]
  })
  const count = Math.min(spots.length, wanted), flat = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) flat.set([spots[i].x, spots[i].y, spots[i].z, spots[i].turn], i * 4)
  return { scale, spots: flat, count }
}

/**
 * Fra le grandezze con cui ci stanno tutti, quella che copre di più il davanti; a parità, la più grande. Il massimo cade sempre dove una
 * colonna, una pila o una fila in più entra appena: bastano quelle. Uno, almeno, si vede sempre, anche se il ripiano è stretto.
 */
function sizeFor(boards: readonly Board[], piece: Piece, wanted: number): number {
  const sizes = new Set([BIGGEST])
  for (const { width, depth, clear } of boards) {
    for (let n = 1; n <= wanted; n++) for (const size of [((width + GAP) / n - GAP) / piece.width, ((depth + GAP) / n - GAP) / piece.depth, Math.min(clear, n > 1 ? PILE : clear) / n / piece.height]) {
      if (size > 1 && size < BIGGEST) sizes.add(size)
    }
  }
  let best = 1, most = 0
  for (const scale of [...sizes].sort((a, b) => b - a)) {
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

/** Sempre lo stesso numero fra −1 e 1 per lo stesso posto. */
const shake = (i: number): number => ((i * 7919 + 31) % 97) / 48 - 1

/** Quanti pezzi si disegnano, sapendo quanti ce ne sono. Un ripiano sembra vuoto solo se lo è davvero. */
export function drawn(units: number, capacity: number, count: number): number {
  if (units <= 0) return 0
  return Math.min(count, capacity > count ? Math.max(1, Math.ceil((units * count) / capacity)) : units)
}
