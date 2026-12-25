// Se i pezzi che un ripiano promette ci stanno a grandezza vera. Per ogni arredo di sala si scrive come si potrebbe fare; per ogni prodotto
// che ci può andare si contano file, colonne e strati. Prima con 2 cm fra un pezzo e l'altro, poi attaccati, poi girati di un quarto.
import { codes, type Row } from './csv'
import { hundredths, need, type View } from './view'

/** Quanti lati ha, quante colonne per lato, quanti livelli per colonna; quanto è larga e profonda un'asse, in centimetri. */
type Build = readonly [sides: number, columns: number, levels: number, width: number, depth: number, special?: number | 'hooks' | 'rail']
/**
 * L'ultima cosa, se c'è: fin dove arriva il mucchio, per un arredo aperto sopra (gli altri hanno `luce` nel catalogo); `hooks`, i pezzi
 * sono appesi uno dietro l'altro; `rail`, sono grucce lungo una barra. Senza niente stanno in piedi, in file e colonne, a strati.
 */
const BUILDS: Readonly<Record<string, Build>> = {
  '001': [1, 1, 4, 92, 55], '002': [1, 1, 4, 192, 55], '003': [1, 1, 4, 192, 55], '004': [1, 2, 3, 92, 55], '005': [2, 1, 4, 192, 42],
  '006': [2, 2, 4, 192, 42], '007': [2, 1, 3, 192, 42], '008': [1, 1, 4, 129, 55], '009': [1, 1, 4, 129, 55], '010': [1, 1, 4, 92, 55],
  '011': [1, 2, 2, 46, 45, 'hooks'], '012': [1, 1, 4, 92, 55], '013': [1, 1, 3, 192, 55], '014': [1, 1, 2, 192, 55], '015': [1, 1, 5, 192, 55],
  '016': [1, 1, 5, 88, 60], '017': [1, 2, 5, 88, 60], '018': [1, 3, 5, 88, 60], '019': [1, 1, 4, 188, 60], '020': [1, 2, 4, 188, 60],
  '021': [1, 1, 5, 88, 60], '022': [1, 1, 2, 88, 60], '023': [1, 5, 1, 37, 70], '024': [1, 5, 1, 37, 70], '025': [1, 12, 1, 72, 62, 45],
  '026': [1, 3, 2, 90, 60], '027': [1, 2, 1, 94, 70], '028': [1, 3, 1, 94, 70], '029': [2, 3, 1, 94, 85], '030': [1, 1, 5, 88, 60],
  '031': [1, 2, 5, 88, 60], '032': [1, 1, 3, 92, 55], '033': [2, 5, 1, 94, 85], '034': [1, 1, 1, 90, 80, 45], '035': [1, 1, 1, 90, 80, 45],
  '036': [1, 2, 1, 90, 45, 45], '037': [1, 2, 2, 90, 45, 45], '038': [1, 3, 2, 90, 45, 45], '039': [4, 1, 2, 90, 45, 45], '040': [1, 2, 3, 95, 32, 45],
  '041': [1, 2, 4, 144, 60], '042': [1, 1, 1, 90, 90, 60], '043': [1, 2, 2, 90, 45, 45], '044': [1, 1, 3, 90, 45], '045': [1, 1, 3, 90, 30, 45],
  '046': [1, 1, 2, 90, 45, 40], '047': [1, 1, 3, 92, 55], '048': [1, 1, 4, 188, 55], '049': [1, 1, 3, 92, 55], '050': [1, 3, 1, 62, 60],
  '051': [1, 4, 1, 47, 60], '052': [1, 3, 2, 62, 60], '053': [1, 6, 2, 64, 60], '054': [1, 3, 1, 31, 70],
  '061': [1, 2, 1, 95, 50, 'rail'], '062': [2, 2, 1, 95, 50, 'rail'], '063': [4, 1, 1, 110, 50, 'rail'], '064': [4, 1, 1, 45, 50, 'rail'],
  '065': [1, 1, 1, 60, 50, 'rail'], '066': [1, 2, 1, 95, 50, 'rail'], '067': [2, 2, 1, 95, 45, 60], '068': [1, 1, 6, 188, 40], '069': [1, 1, 3, 190, 28],
  '072': [1, 1, 3, 92, 60], '075': [1, 2, 2, 96, 45, 'hooks'], '076': [2, 1, 1, 192, 45, 70], '077': [2, 2, 1, 146, 45, 70], '078': [1, 2, 3, 95, 33, 70],
  '079': [4, 1, 1, 95, 65, 70], '080': [4, 1, 1, 46, 38, 30], '081': [1, 3, 2, 98, 45, 'hooks'], '082': [1, 3, 1, 62, 78, 70],
  '085': [1, 3, 2, 64, 45, 'hooks'], '086': [1, 2, 1, 94, 70, 70], '088': [1, 1, 3, 188, 40], '089': [1, 2, 3, 94, 40], '090': [4, 1, 4, 45, 25],
  '091': [1, 4, 2, 48, 45, 'hooks'], '092': [1, 1, 1, 90, 90, 70], '093': [1, 1, 4, 92, 60], '094': [2, 2, 1, 95, 45, 70], '095': [1, 3, 1, 98, 90, 300],
  '096': [4, 1, 2, 95, 95], '097': [1, 2, 2, 96, 45, 'hooks'], '098': [1, 2, 3, 94, 60], '099': [1, 3, 1, 100, 190, 130], '100': [1, 4, 2, 74, 45, 'hooks'],
  '101': [1, 4, 1, 23, 60], '102': [1, 4, 2, 48, 45, 'hooks'], '103': [1, 2, 2, 144, 75], '104': [4, 1, 1, 200, 150, 300], '105': [1, 3, 2, 64, 55],
  '106': [2, 1, 3, 46, 45], '107': [1, 1, 1, 90, 90, 60],
}
/** Sotto c'è un ripiano chiuso, sopra il piano è aperto. */
const HALF_OPEN = '103'
/** Quanto può stare in alto l'ultima asse, in centimetri. */
const REACH = 150

interface Shelf { readonly boards: number; readonly width: number; readonly depth: number; readonly height: number; readonly how: 'stacked' | 'hooks' | 'rail' }

/** Com'è un ripiano di un arredo. Se l'arredo fatto così non torna con il catalogo, dice perché. */
export function shelfOf(view: View, piece: Row<'arredi'>): Shelf | string {
  if (!Object.hasOwn(BUILDS, piece.codice)) return 'tiene merce, ma in scripts/rules/catalog/geometry.ts non c’è scritto com’è fatto'
  const [sides, columns, levels, width, depth, special] = BUILDS[piece.codice]
  const clearance = view.data(piece).get('luce'), pile = typeof special === 'number' ? special : undefined
  if ((clearance === undefined) === (pile === undefined)) return clearance === undefined ? 'manca «luce=», e non è un arredo aperto sopra' : 'ha «luce=», ma è un arredo aperto sopra'
  const boards = (sides * columns * levels) / Number(piece.ripiani)
  if (!Number.isInteger(boards)) return `${piece.ripiani} ripiani non si dividono in ${sides * columns * levels} assi`
  const height = Number(clearance ?? pile), how = typeof special === 'string' ? special : 'stacked'
  if (clearance !== undefined && how !== 'rail') {
    const tall = 10 + (levels - (piece.codice === HALF_OPEN ? 1 : 0)) * (height + 3), last = 10 + (levels - 1) * (height + 3)
    if (tall > Math.round(Number(piece.alto) * 100) + 1) return `con ${levels} livelli da ${height} cm è alto ${tall} cm, il catalogo dice ${piece.alto} m`
    if (last > REACH) return `l’ultima asse sta a ${last} cm: più di ${REACH} non ci si arriva`
  }
  return { boards, width, depth, height, how }
}

/** Quanti strati servono per `count` pezzi. Se il pezzo non entra, infiniti. */
function layers(count: number, [width, depth, height]: readonly [number, number, number], shelf: Shelf, gap: number, turned: boolean): number {
  if (shelf.how === 'rail') return height <= shelf.height && count * depth <= shelf.width ? 1 : Infinity
  const ways = turned ? [[width, depth], [depth, width]] : [[width, depth]]
  const inOne = Math.max(...ways.map(([w, d]) => {
    const deep = shelf.how === 'hooks' ? shelf.depth / d : (shelf.depth + gap) / (d + gap)
    return Math.floor((shelf.width + gap) / (w + gap)) * Math.floor(deep)
  })) * shelf.boards
  return inOne === 0 ? Infinity : Math.ceil(count / inOne)
}

/** Se `count` pezzi ci stanno, in almeno uno dei tre modi. */
export function holds(shelf: Shelf, count: number, measures: readonly [number, number, number]): boolean {
  const most = Math.max(Math.floor(shelf.height / measures[2]), shelf.how === 'rail' ? 1 : 0)
  return layers(count, measures, shelf, 2, false) <= most || layers(count, measures, shelf, 0, false) <= most || layers(count, measures, shelf, 0, true) <= most
}

/** CA-12 rifatta da capo, senza la funzione del gioco: così le due si controllano a vicenda. */
export function canStand(view: View, piece: Row<'arredi'>, product: Row<'prodotti'>): 'yes' | 'no' | 'too tall' {
  if (piece.accesso_clienti === 'nessuno') return 'no'
  const welcome = ['dept-drinks', 'dept-fruit', 'dept-vegetables'].includes(product.reparto)
  const right = piece.ambiente === product.ambiente || (piece.ambiente === 'freddo' && product.ambiente === 'normale' && welcome)
  if (!right || !codes(need(view.shapes.get(product.forma), `la forma ${product.forma}`).arredi_adatti).includes(piece.codice)) return 'no'
  if (hundredths(product.ingombro) > hundredths(piece.spazio)) return 'no'
  const clearance = view.data(piece).get('luce')
  return clearance !== undefined && view.measures(product)[2] > Number(clearance) ? 'too tall' : 'yes'
}
