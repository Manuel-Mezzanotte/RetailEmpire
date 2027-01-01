// I controlli sugli arredi: la guida, i prezzi, come stanno, a che cosa servono.
import { at, difference, RULES, SAYS_WHERE, sum, type Check } from '../check'
import { anyRows, codes, FILE_NAMES, type Row } from '../csv'
import type { Problem } from '../problems'
import { hundredths, need, type View } from '../view'

type Piece = Row<'arredi'>
const byCode = (cell: string): string[] => cell.split(' ')
const euro = (piece: Piece): number => Number(piece.prezzo)
const fullSize = (piece: Piece): number => Number(piece.ripiani) * hundredths(piece.spazio)
const cellsOf = (piece: Piece): number => Number(piece.largo) * Math.max(1, Number(piece.profondo))

/** I codici che non si usano: decisioni 35, 52, 55, 56 e 59. Gli altri non si rinumerano. */
const EMPTY = byCode('055 056 057 058 059 060 073 074 083 084 087 160 161 181 183 184 185 186')
/** I sei arredi con un nome nostro. */
const OUR_NAMES: Readonly<Record<string, string>> = {
  '052': 'Vetrina per salumi e formaggi', '053': 'Vetrina lunga per salumi e formaggi', '054': 'Angolo per vetrina salumi', '132': 'Carrello per ingombranti',
  '124': 'Scaffale refrigerato',
  '187': 'Panca da interno',
}
const READ_AS_TEXT = /^(nome_it|nome_en|note|mansioni|divisa|testo_\d)$/

/** Ciò che nel gioco non c'è: chi produce, taglia, consiglia, consegna, conta o apre una vetrina (decisioni 35, 52, 55, 56, 59). */
const START = String.raw`(?<![\p{L}\p{N}_])`, END = String.raw`(?![\p{L}\p{N}_])`
const NOT_IN_GAME = new RegExp([
  'laborator', `${START}tegli`, 'portategli', 'ingredient', 'impast', 'inforn', 'sforn', 'panettier', 'banc(?:o|hi) servit', 'banco gastronomia', 'affettat', 'eliminacode',
  'bilancia da banco', `${START}ritir`, 'campion', 'consulen', '(?:banco|punto|addett[oi] alle) informazion', 'prenot', 'specialist', 'camerin', 'blindat',
  'vetrin[ae] (?:chius|protett|illuminat)', 'chius[aeio] a chiave', 'inventari', 'ammanc', 'palmar', `${START}filmat`, `${START}registra(?:no|re|t[aeio])?${END}`,
  `${START}registrazion`, `${START}si rived`,
  'service.counter', `${START}dough`, 'slicer', `${START}baker${END}`, 'tray.cart', 'pick-?up', 'ticket', 'now.serving', 'advisor', 'information.desk', 'info.clerk',
  `${START}sample`, 'reserv', 'fitting.room', 'armored', 'lit.display', 'protected.(?:case|display)', 'locked', 'inventor', 'handheld', 'shrinkage', 'footage',
  `${START}record(?:s|ing|ed)?${END}`, 'replay',
].join('|'), 'giu')

/** Prezzo, larghezza e profondità scritti nella guida. */
const FROM_GUIDE: readonly (readonly [code: string, price: number, width: number, depth: number])[] = [
  ['001', 150, 1, 1], ['002', 380, 2, 1], ['005', 350, 2, 1], ['016', 1000, 1, 1], ['017', 1250, 2, 1], ['108', 600, 1, 1], ['037', 280, 2, 1], ['027', 1000, 2, 1],
  ['052', 2100, 2, 1], ['196', 65, 1, 1],
]
const PRICES_FROM_GUIDE: Readonly<Record<string, number>> = { '259': 350, '260': 500, '271': 150, '276': 600, '277': 1200 }
const DATA_FROM_GUIDE: readonly (readonly [code: string, word: string, value: string])[] = [
  ['175', 'cestini', '10'], ['182', 'cestini', '25'], ['177', 'carrelli', '8'], ['177', 'media-carrelli', '20'], ['179', 'carrelli', '40'],
]

/** Le fasce di prezzo di pag. 59, divise come in SO-64. */
const PRICE_RANGES: readonly (readonly [name: string, codes: string, from: number, to: number])[] = [
  ['Scaffalature', '001-015 118-121 123 124', 150, 1500], ['Frigoriferi', '016-026 052-054', 800, 6000], ['Congelatori', '027-033', 1000, 8000],
  ['Casse tradizionali', '108-111', 600, 4500], ['Casse automatiche', '112 113', 5000, 15000], ['Attrezzature industriali', '122 125 126 133 134', 2000, 25000],
  ['Montacarichi', '135', 30000, 80000],
]
/** Dal più piccolo al più grande: chi tiene di più costa di più. */
const SERIES = [
  '001 002 003 014', '007 005 006', '016 017 018', '019 020', '027 028 029 033', '030 031', '034 036 037 038 039', '046 047', '054 052 053', '061 062 063', '076 077', '088 089',
  '118 119 120 122', '119 121', '124 125', '092 104',
]

const STANDS = ['pavimento', 'parete', 'soffitto', 'sopra', 'a-terra', 'passaggio', 'esterno', 'piazzale']
/** Gli arredi aperti sopra: non c'è un'altezza da rispettare. */
const OPEN_ABOVE = byCode('025 034 035 036 037 038 039 040 042 043 045 046 067 076 077 078 079 080 082 086 092 094 095 099 104 107')
const WITH_SWING_DOORS = byCode('016 017 018 021 022 030 031 033')
/** Ciò che un arredo fa e si legge in `dati`. La luce di una lampada si vede, ma non conta (AS-67). */
const USEFUL_WORDS = ['cestini', 'carrelli', 'posti', 'terminali', 'colli', 'auto', 'moto', 'bici']
/** Nella fase 1 sono già nel piazzale, e non si comprano (CA-05). */
const ALREADY_THERE = ['260', '272']

/** Come CO-E19 chiama i pezzi della strada. */
const ROAD_PIECES: Readonly<Record<string, string>> = {
  'Raccordo di ingresso': '269', 'Raccordo di uscita': '270', 'Corsia a senso unico': '266', 'Corsia a doppio senso': '267', 'Curva': '268',
}
/** Un esempio di un capitolo, con la sua tabella. */
function exampleOf(chapter: string, code: string): string {
  const from = chapter.indexOf(`**${code} · `), to = chapter.indexOf('\n**CO-', from + 3)
  if (from < 0) throw new Error(`nel cap. 2 non trovo più ${code}`)
  return chapter.slice(from, to < 0 ? undefined : to)
}
const priceIn = (text: string, words: RegExp): number => Number(words.exec(text)?.[1].replaceAll('.', ''))

/** Se `a` si può già comprare quando si può comprare `b`. */
function readyBefore(view: View, a: Piece, b: Piece): boolean {
  if (a.nodo === 'partenza') return true
  if (b.nodo === 'partenza') return false
  if (a.nodo === b.nodo) return view.ringOf(a) <= view.ringOf(b)
  return view.ringOf(a) === 1 && view.withRequired(new Map([[b.nodo, 1]])).has(a.nodo)
}

/** Se `count` pezzi di `a`, affiancati, valgono almeno quanto `b` in tutto, e di più in qualcosa. */
function beats(view: View, a: Piece, count: number, b: Piece): boolean {
  const [dataA, dataB] = [view.data(a), view.data(b)]
  // ogni coppia: quanto vale il primo, quanto il secondo; di più è meglio
  const pairs: [number, number][] = [
    [euro(b), count * euro(a)], [cellsOf(b), count * cellsOf(a)], [count * Number(a.attrattiva), Number(b.attrattiva)],
    [Number(dataB.has('ante-girevoli')), Number(dataA.has('ante-girevoli'))],
  ]
  if (b.spazio !== '') {
    const kept = view.holds(b.codice), byA = view.holds(a.codice)
    for (const id of kept) {
      if (!byA.has(id) && !view.inStockroom(b)) return false
      const goods = view.goods(id)
      pairs.push([count * Number(a.ripiani) * view.capacity(a, goods), Number(b.ripiani) * view.capacity(b, goods)])
    }
    pairs.push([count * Number(a.ripiani), Number(b.ripiani)])
  } else for (const word of ['cestini', 'carrelli', 'raggio', 'posti']) {
    pairs.push([(word === 'raggio' ? 1 : count) * Number(dataA.get(word) ?? 0), Number(dataB.get(word) ?? 0)])
  }
  return pairs.every(([x, y]) => x >= y) && pairs.some(([x, y]) => x > y)
}

/** Due arredi che fanno lo stesso lavoro, e quindi si possono confrontare. */
function sameJob(view: View, a: Piece, b: Piece): boolean {
  if (a === b || view.data(a).has('scena') || a.ambiente !== b.ambiente || a.postazione_di !== b.postazione_di || a.serve_addetto !== b.serve_addetto) return false
  if ((a.spazio === '') !== (b.spazio === '') || view.inStockroom(a) !== view.inStockroom(b)) return false
  // una cassa non si sceglie per le sue buste
  if (b.spazio !== '' && !view.isCheckout(a) && !view.isCheckout(b)) return true
  // fra gli altri si guarda solo chi è della stessa famiglia, e nessuno dei due ha una regola sua
  return a.kit === b.kit && a.posa === b.posa && !SAYS_WHERE.test(a.note + b.note) && view.data(a).get('stagione') === view.data(b).get('stagione')
}

/** Se dalle colonne si vede che un arredo serve a qualcosa. */
const useful = (view: View, piece: Piece): boolean =>
  piece.spazio !== '' || piece.postazione_di !== '' || piece.attrattiva !== '0' || USEFUL_WORDS.some((word) => view.data(piece).has(word))

/** Da quale fase c'è ogni regola dei capitoli, e quali regole nominano ogni arredo con il suo codice. */
function rulesOf(chapters: Iterable<string>): { phases: Map<string, number>; naming: Map<string, string[]> } {
  const phases = new Map<string, number>(), naming = new Map<string, string[]>()
  for (const text of chapters) {
    const starts = [...text.matchAll(/^\*\*([A-Z]{2}-\d+) · /gm)]
    for (const [i, { 1: rule, index }] of starts.entries()) {
      const body = text.slice(index, starts[i + 1]?.index)
      phases.set(rule, Number(/`fase (\d)/.exec(body)?.[1] ?? 9))
      const bare = body.replace(/guida[^`]*`|\d+ ?€/g, '')
      for (const [, from, to] of bare.matchAll(/(?<![\d.,–-])(\d{3})(?:[-–](\d{3}))?(?![\d.,]*\d)/g)) {
        for (const code of to && from < to ? codes(`${from}-${to}`) : [from]) naming.set(code, [...(naming.get(code) ?? []), rule])
      }
    }
  }
  return { phases, naming }
}

export const furniture: readonly Check[] = [{
  group: 'Arredi',
  says: 'I 266 arredi hanno i codici della guida, da 001 a 284. Diciotto restano vuoti e nessuna voce li nomina. Nomi e 15 categorie coincidono con la guida (22, 29-34), tranne i sei nomi scelti da noi.',
  * compare(view) {
    const wanted = codes('001-284').filter((code) => !EMPTY.includes(code)), { onlyA, onlyB } = difference(wanted, view.furniture.keys())
    if (onlyA.length) yield { file: 'arredi.csv', column: 'codice', text: `mancano ${onlyA.join(', ')}` }
    for (const code of onlyB) yield at('arredi', view.piece(code), 'codice', `${code} non è un codice della guida, o è uno dei diciotto vuoti`)
    const order = view.files.arredi.rows.find((row, i, rows) => i > 0 && row.codice <= rows[i - 1].codice)
    if (order) yield at('arredi', order, 'codice', `${order.codice} non è al suo posto: i codici vanno in ordine`)

    for (const [code, piece] of view.furniture) {
      const name = OUR_NAMES[code] ?? view.guide().furniture.get(code)
      if (piece.nome_it !== name) yield at('arredi', piece, 'nome_it', `«${piece.nome_it}» nella guida si chiama «${name}»`)
    }
    for (const { name, count, from, to } of view.guide().categories) {
      if (to - from + 1 !== count) yield { text: `nella guida «${name}» ha ${count} arredi, ma da ${from} a ${to} sono ${to - from + 1}` }
      for (const [code, piece] of view.furniture) {
        const inside = Number(code) >= from && Number(code) <= to
        if (inside !== (piece.categoria === name)) yield at('arredi', piece, 'categoria', `«${piece.categoria}»: nella guida «${name}» va da ${from} a ${to}`)
      }
    }
    for (const file of FILE_NAMES) for (const row of anyRows(view.files, file)) for (const column of view.files[file].columns) {
      if (!READ_AS_TEXT.test(column)) continue
      // SQ-184 è una regola, non l'arredo 184
      const named = [...row[column].replace(RULES, '').matchAll(/(?<![\d.,])\d{3}(?![\d.,]*\d)/g)].map(([code]) => code).filter((code) => EMPTY.includes(code))
      if (named.length) yield at(file, row, column, `nomina ${named.join(', ')}, che non c’è`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Tutto ciò che si vende è già pronto e il cliente lo prende da solo: in nessun file c’è qualcuno, o qualcosa, che produce, taglia, consiglia, consegna o apre una vetrina chiusa. Non ci sono camerini, nessuno conta i pezzi e le telecamere non registrano.',
  * find(view) {
    for (const file of FILE_NAMES) for (const row of anyRows(view.files, file)) for (const column of view.files[file].columns) {
      const found = row[column].match(NOT_IN_GAME)
      if (found) yield at(file, row, column, `nel gioco non c’è: «${[...new Set(found)].join('», «')}»`)
    }
    // le vetrine per salumi e formaggi sono frigoriferi come gli altri: davanti il cliente e chi rifornisce, nessuna postazione
    for (const code of ['052', '053', '054']) {
      const piece = view.piece(code), wanted = { accesso_clienti: 'fronte', accesso_addetti: 'fronte', serve_addetto: 'no', postazione_di: '', ambiente: 'freddo' } as const
      for (const [column, value] of Object.entries(wanted) as [keyof typeof wanted, string][]) if (piece[column] !== value) yield at('arredi', piece, column, `«${piece[column]}»: il cliente si serve da solo, ci vuole «${value}»`)
      if (view.data(piece).has('tocca')) yield at('arredi', piece, 'dati', 'una vetrina non deve toccarne un’altra')
    }
    const served = byCode('108 109 110 111 114')
    for (const [code, piece] of view.furniture) if ((piece.serve_addetto === 'sì') !== served.includes(code)) yield at('arredi', piece, 'serve_addetto', `«${piece.serve_addetto}»: serve una persona solo a ${served.join(', ')}`)
  },
}, {
  group: 'Arredi',
  says: 'Prezzi e misure scritti nella guida sono rispettati (8, 19, 23, 40, 60).',
  * find(view) {
    const wrong = (code: string, column: keyof Piece & string, value: number): Problem[] =>
      Number(view.piece(code)[column]) === value ? [] : [at('arredi', view.piece(code), column, `${view.piece(code)[column]}: la guida dice ${value}`)]
    for (const [code, price, width, depth] of FROM_GUIDE) yield * [...wrong(code, 'prezzo', price), ...wrong(code, 'largo', width), ...wrong(code, 'profondo', depth)]
    for (const [code, price] of Object.entries(PRICES_FROM_GUIDE)) yield * wrong(code, 'prezzo', price)
    yield * wrong('265', 'prezzo', 2500 - euro(view.piece('260')))
    yield * [...wrong('001', 'attrattiva', 1), ...wrong('002', 'attrattiva', 3)]
    for (const [code, word, value] of DATA_FROM_GUIDE) {
      const found = view.data(view.piece(code)).get(word)
      if (found !== value) yield at('arredi', view.piece(code), 'dati', `${word}=${found ?? ''}: la guida dice ${value}`)
    }
  },
}, {
  group: 'Arredi',
  says: 'I progetti di parcheggio e gli esempi con le corsie del cap. 2 costano quanto i loro pezzi (60). Una curva costa quanto una corsia a senso unico.',
  * compare(view) {
    // un pezzo può tornare in più righe: ogni volta si conta di nuovo
    type Pieces = readonly (readonly [code: string, count: number])[]
    const said = (what: string, wanted: number, pieces: Pieces): Problem[] => {
      const cost = sum(pieces.map(([code, count]) => euro(view.piece(code)) * count))
      return cost === wanted ? [] : [{ file: 'arredi.csv', column: 'prezzo', text: `${what}: i pezzi (${[...new Set(pieces.map(([code]) => code))].join(', ')}) costano ${cost} €, dovrebbero costarne ${wanted}` }]
    }
    yield * said('quattro posti auto', 2500, [['260', 4], ['259', 1], ['271', 1]])
    yield * said('otto posti auto', 5570, [['260', 8], ['267', 4], ['259', 2], ['271', 1]])
    yield * said('sedici posti auto', 10640, [['260', 16], ['267', 8], ['259', 3], ['271', 1]])
    if (view.piece('268').prezzo !== view.piece('266').prezzo) yield at('arredi', view.piece('268'), 'prezzo', `la curva costa ${view.piece('268').prezzo} €, la corsia a senso unico ${view.piece('266').prezzo}`)
    yield * said('CO-E18', priceIn(exampleOf(view.chapter(2), 'CO-E18'), /si spendono ([\d.]+) €/), [['260', 4], ['267', 4]])
    const road = exampleOf(view.chapter(2), 'CO-E19'), rows = [...road.matchAll(/^\| ([^|]+?) \| ([^|]+) \|/gm)].filter(([, name]) => Object.hasOwn(ROAD_PIECES, name))
    yield * said('CO-E19', priceIn(road, /pezzi: ([\d.]+) €/), rows.map(([, name, places]) => [ROAD_PIECES[name], [...places.matchAll(/\(\d+, \d+\)/g)].length]))
  },
}, {
  group: 'Arredi',
  says: 'Gli altri prezzi stanno nelle fasce della guida (59), divise come nel cap. 5. La scaffalatura portapallet conta fra le attrezzature industriali.',
  * find(view) {
    for (const [name, range, from, to] of PRICE_RANGES) for (const piece of codes(range).map((code) => view.piece(code))) {
      if (euro(piece) < from || euro(piece) > to) yield at('arredi', piece, 'prezzo', `${piece.prezzo} €: «${name}» va da ${from} a ${to} €`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Nella stessa serie, più capienza vuol dire prezzo più alto. Il varco doppio costa più di uno singolo e meno di due.',
  * find(view) {
    for (const series of SERIES) {
      const pieces = byCode(series).map((code) => view.piece(code))
      for (const [i, bigger] of pieces.entries()) {
        const smaller = pieces[i - 1]
        if (smaller && fullSize(smaller) >= fullSize(bigger)) yield at('arredi', bigger, 'spazio', `${bigger.codice} deve tenere più di ${smaller.codice}: ${fullSize(bigger) / 100} contro ${fullSize(smaller) / 100}`)
        if (smaller && euro(smaller) >= euro(bigger)) yield at('arredi', bigger, 'prezzo', `${bigger.codice} deve costare più di ${smaller.codice}: ${bigger.prezzo} € contro ${smaller.prezzo}`)
      }
    }
    const [one, two] = [euro(view.piece('168')), euro(view.piece('169'))]
    if (two <= one || two >= 2 * one) yield at('arredi', view.piece('169'), 'prezzo', `il varco doppio costa ${two} €, uno singolo ${one}`)
  },
}, {
  group: 'Arredi',
  says: 'Nessun arredo perde su tutto contro uno che si apre con lui o prima, nemmeno contro più pezzi di quello, affiancati: prezzo, posto, attrattiva e capienza prodotto per prodotto. Vale fra chi espone o conserva merce, e fra gli altri nella stessa famiglia di modelli.',
  * find(view) {
    const all = [...view.furniture.values()]
    for (const loser of all) {
      if (view.data(loser).has('scena')) continue
      for (const winner of all) {
        if (!sameJob(view, winner, loser) || !readyBefore(view, winner, loser)) continue
        const most = Math.min(Math.floor(euro(loser) / euro(winner)), Math.floor(cellsOf(loser) / cellsOf(winner)))
        const count = Array.from({ length: most }, (_, i) => i + 1).find((some) => beats(view, winner, some, loser))
        if (count) yield at('arredi', loser, 'prezzo', `${loser.codice} «${loser.nome_it}» (${loser.prezzo} €) perde su tutto contro ${count} × ${winner.codice} «${winner.nome_it}» (${winner.prezzo} €)`)
      }
    }
  },
}, {
  group: 'Arredi',
  says: 'Ogni arredo ha uno degli otto modi di stare. Chi sta appeso a un muro ha profondità 0, e solo lui. Chi va appoggiato o appeso sopra qualcosa dice sopra che cosa, e quella cosa c’è già nella stessa fase.',
  * find(view) {
    for (const piece of view.furniture.values()) {
      const data = view.data(piece), below = data.get('su'), touched = data.get('tocca')
      if (!STANDS.includes(piece.posa)) yield at('arredi', piece, 'posa', `«${piece.posa}» non è uno degli otto modi di stare (CA-08)`)
      if ((piece.posa === 'parete') !== (piece.profondo === '0')) yield at('arredi', piece, 'profondo', `${piece.profondo}, con posa «${piece.posa}»: 0 è solo di ciò che sta appeso a un muro`)
      if (piece.posa === 'sopra') {
        if (below === undefined) yield at('arredi', piece, 'dati', 'sta sopra qualcosa: manca «su=»')
        for (const column of ['accesso_clienti', 'accesso_addetti'] as const) if (piece[column] !== 'nessuno') yield at('arredi', piece, column, `«${piece[column]}»: una cosa appoggiata non ha lati`)
      }
      for (const code of touched === undefined ? [] : codes(touched)) if (!view.furniture.has(code)) yield at('arredi', piece, 'dati', `«tocca=${touched}»: ${code} non c’è`)
      if (below === undefined || view.structure.has(below)) continue
      const bases = codes(below).map((code) => view.furniture.get(code))
      if (bases.includes(undefined)) yield at('arredi', piece, 'dati', `«su=${below}»: non c’è`)
      else if (bases.every((base) => Number(base?.fase) > Number(piece.fase))) yield at('arredi', piece, 'fase', `nella fase ${piece.fase} non c’è ancora niente su cui metterlo`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Chi espone merce ha un lato per i clienti e uno per gli addetti, e così ogni cassa. I depositi ne hanno solo uno per gli addetti.',
  * find(view) {
    for (const piece of [...view.onSale(), ...view.checkouts(), ...view.stockroom()]) {
      if (piece.accesso_addetti === 'nessuno') yield at('arredi', piece, 'accesso_addetti', '«nessuno»: chi rifornisce non ci arriva')
      if ((piece.accesso_clienti === 'nessuno') !== view.inStockroom(piece)) yield at('arredi', piece, 'accesso_clienti', `«${piece.accesso_clienti}»: i clienti arrivano alle casse e a chi espone merce, e non ai depositi`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Ogni arredo che espone merce dice quanti centimetri ha liberi in altezza, tranne quelli aperti sopra. Le ante che girano sono quelle dei frigoriferi e dei freezer a porte e della parte alta del 033, e i loro numeri stanno fra i ripiani dell’arredo.',
  * find(view) {
    const onSale = new Set(view.onSale())
    for (const piece of view.furniture.values()) {
      const data = view.data(piece), clearance = data.has('luce'), wanted = onSale.has(piece) && !OPEN_ABOVE.includes(piece.codice)
      if (clearance !== wanted) yield at('arredi', piece, 'dati', wanted ? 'manca «luce=»: i centimetri liberi in altezza' : 'ha «luce=», ma sopra è aperto o non espone merce')
      const doors = data.get('ante-girevoli')
      if ((doors !== undefined) !== WITH_SWING_DOORS.includes(piece.codice)) yield at('arredi', piece, 'dati', doors === undefined ? 'mancano le ante che girano' : 'ha delle ante che girano, ma non è un frigorifero a porte')
      if (doors === undefined) continue
      const shelves = doors.split(',').flatMap((part) => {
        const [from, to = from] = part.split('-').map(Number)
        return Array.from({ length: to - from + 1 }, (_, i) => from + i)
      })
      const count = Number(piece.ripiani)
      if (shelves.some((shelf, i) => shelf < 1 || shelf > count || (i > 0 && shelf <= shelves[i - 1]))) yield at('arredi', piece, 'dati', `«ante-girevoli=${doors}»: i ripiani vanno da 1 a ${count}, in ordine`)
      if ((shelves.length === count) === (piece.codice === '033')) yield at('arredi', piece, 'dati', `«ante-girevoli=${doors}»: solo il 033 ha anche dei ripiani senza anta`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Un arredo o serve a qualcosa o è di scena. Se il suo effetto non si vede dalle colonne, la nota cita la regola o il capitolo che glielo dà. Gli arredi di scena non hanno nessun effetto, e la nota lo dice al giocatore.',
  * find(view) {
    for (const piece of view.furniture.values()) {
      if (view.data(piece).has('scena')) {
        if (useful(view, piece) || piece.serve_addetto === 'sì') yield at('arredi', piece, 'dati', `${piece.codice} è di scena, ma dalle colonne ha un effetto`)
        if (!piece.note.includes('non cambia i conti')) yield at('arredi', piece, 'note', 'un arredo di scena dice al giocatore che «non cambia i conti»')
      } else if (!useful(view, piece) && !SAYS_WHERE.test(piece.note)) yield at('arredi', piece, 'note', `${piece.codice} non ha un effetto e non è di scena: la nota dica quale regola lo usa`)
    }
  },
}, {
  group: 'Arredi',
  says: 'Nessun arredo si compra prima di servire: tiene merce, dà attrattiva (dalla fase 2), oppure la regola che lo usa è della sua fase o di una prima. Fanno eccezione il posto auto e il marciapiede: nella fase 1 sono già nel piazzale e non si comprano.',
  * compare(view, { chapters }) {
    const { phases, naming } = rulesOf(chapters.values())
    for (const [code, piece] of view.furniture) {
      if (piece.spazio !== '' || view.data(piece).has('scena')) continue
      const rules = [...(piece.note.match(RULES) ?? []), ...(naming.get(code) ?? [])]
      const useful = Math.min(piece.attrattiva === '0' ? 9 : 2, ...rules.map((rule) => phases.get(rule) ?? 9)), known = ALREADY_THERE.includes(code)
      const from = known ? Math.max(useful, 2) : useful
      if ((from > Number(piece.fase)) !== known) yield at('arredi', piece, 'fase', known ? `${piece.fase}: nella fase 1 è già nel piazzale` : `${piece.fase}: prima della fase ${from} non serve a niente`)
    }
  },
}, {
  group: 'Arredi',
  says: 'I posti a sedere per la pausa sono quelli del cap. 6: uno per sedia e poltrona, due per il divano. Fuori dalla sala pausa c’è solo quello del bagno: nessun cliente si siede ad aspettare.',
  * find(view) {
    const wanted: Readonly<Record<string, string>> = { '139': '1', '140': '2', '141': '1', '192': '1' }
    for (const [code, piece] of view.furniture) {
      const spots = view.data(piece).get('posti')
      if (spots !== wanted[code]) yield at('arredi', piece, 'dati', `${code}: posti ${spots ?? 'nessuno'}, dovrebbero essere ${wanted[code] ?? 'nessuno'}`)
    }
    for (const code of Object.keys(wanted)) need(view.furniture.get(code), `l’arredo ${code}`)
  },
}, {
  group: 'Arredi',
  says: 'Ogni arredo appartiene a una sola famiglia di modelli, e tutti quelli della stessa famiglia hanno le stesse parti da colorare.',
  * find(view) {
    const first = new Map<string, Piece>()
    for (const piece of view.furniture.values()) {
      if (!piece.kit.startsWith('kit-')) yield at('arredi', piece, 'kit', `«${piece.kit}» deve cominciare con kit-`)
      const model = first.get(piece.kit) ?? piece
      first.set(piece.kit, model)
      if (piece.parti_colorabili !== model.parti_colorabili) yield at('arredi', piece, 'parti_colorabili', `«${piece.parti_colorabili}»: il ${model.codice}, della stessa famiglia ${piece.kit}, ha «${model.parti_colorabili}»`)
    }
  },
}]
