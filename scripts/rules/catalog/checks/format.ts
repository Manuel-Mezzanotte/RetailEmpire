// Come sono scritti gli otto file. Questi controlli vengono prima degli altri: se una cella non si legge, gli altri non hanno niente da dire.
import { at, type FileCheck } from '../check'
import { anyRows, codes, COLUMNS, decimals, FILE_NAMES, LINE, words, type AnyRow, type FileName } from '../csv'
import type { Problem } from '../problems'
import { RINGS } from '../transform'

const RING_COLUMNS = (column: string): string[] => RINGS.map((ring) => `${column}_${ring}`)

const MAY_BE_EMPTY: Readonly<Record<FileName, readonly string[]>> = {
  arredi: ['ambiente', 'ripiani', 'spazio', 'postazione_di', 'parti_colorabili', 'dati', 'note'], prodotti: ['dati', 'note'], materiali: ['note'], reparti: ['note'],
  forme: ['note'], ruoli: [], nodi: ['richiede', ...RING_COLUMNS('apre'), ...RING_COLUMNS('dati'), ...RING_COLUMNS('testo')], struttura: ['dati', 'note'],
}
/** Un'insegna non ha una misura: dipende dal nome (AS-45). */
const SIGN = 'structure-store-sign'

const PREFIXES: Readonly<Partial<Record<FileName, readonly string[]>>> = {
  reparti: ['dept-'], forme: ['shape-'], ruoli: ['role-'], nodi: ['node-'], struttura: ['structure-', 'lot-'],
}
const RESERVED = [...Object.values(PREFIXES).flat(), 'kit-']

const LISTS: Readonly<Partial<Record<FileName, readonly string[]>>> = {
  arredi: ['parti_colorabili'], reparti: ['arredo_consigliato', 'nodi'], forme: ['arredi_adatti'], ruoli: ['postazione'],
  nodi: ['richiede', ...RING_COLUMNS('apre')], struttura: ['misura'],
}
/** Le colonne con i codici della guida, che possono avere degli intervalli. */
const CODE_LISTS = ['arredo_consigliato', 'arredi_adatti', 'postazione']

const WHOLE = /^[1-9]\d*$/, YES = /^sì$/, CODES = /^\d{3}(-\d{3})?(,\d{3}(-\d{3})?)*$/
/** Le parole di `dati` (CA-06), e com'è scritto il loro valore. */
const WORDS: Readonly<Partial<Record<FileName, Readonly<Record<string, RegExp>>>>> = {
  arredi: {
    'anello': /^[2-5]$/, 'su': new RegExp(`${CODES.source}|^structure-[a-z-]+$`), 'tocca': CODES, 'luce': WHOLE,
    'ante-girevoli': /^\d+(-\d+)?(,\d+(-\d+)?)*$/, 'posti': WHOLE, 'terminali': WHOLE, 'colli': WHOLE, 'prezzo-piano': WHOLE, 'cestini': WHOLE, 'carrelli': WHOLE,
    'media-largo': WHOLE, 'media-carrelli': WHOLE, 'media-prezzo': WHOLE, 'raggio': WHOLE, 'stagione': /^(inverno|primavera|estate|autunno|tutte)$/,
    'auto': WHOLE, 'moto': WHOLE, 'bici': WHOLE, 'scena': YES,
  },
  prodotti: { 'simili': /^[a-z0-9-]+$/, 'impulso': YES, 'misure': /^\d+(\.\d)?x\d+(\.\d)?x\d+(\.\d)?$/ },
  nodi: { 'fase': /^[345]$/, 'serve': /^node-[a-z0-9-]+(:[2-5])?([,/]node-[a-z0-9-]+(:[2-5])?)*$/ },
  struttura: { 'prezzo-piano': WHOLE },
}

/** Ogni voce di ogni file. */
function* everyRow(files: Parameters<typeof anyRows>[0]): Generator<[file: FileName, row: AnyRow]> {
  for (const file of FILE_NAMES) for (const row of anyRows(files, file)) yield [file, row]
}

/** Dice ciò che c'è due volte, e dove sta la prima. */
function* repeated(things: Iterable<[file: FileName, row: AnyRow, column: string, value: string]>): Generator<Problem> {
  const first = new Map<string, string>()
  for (const [file, row, column, value] of things) {
    const before = first.get(value)
    if (before === undefined) first.set(value, `${file}.csv, riga ${row[LINE]}`)
    else yield at(file, row, column, `«${row[column]}» c’è già in ${before}`)
  }
}

/**
 * Ciò che ci mette di suo un foglio di calcolo quando salva, e in quale riga comincia. Rovina il file intero: si dice questo e basta, perché
 * tutto il resto ne sarebbe solo la conseguenza.
 */
function* resaved(text: string, lines: readonly string[]): Generator<Problem> {
  const first = lines[0] ?? '', other = first.includes(';') ? undefined : [[',', 'una virgola'], ['\t', 'una tabulazione']].find(([mark]) => first.includes(mark))
  const [broken, foreign] = ['\uFFFD', '\r'].map((mark) => lines.findIndex((line) => line.includes(mark)) + 1)
  if (text.startsWith('\uFEFF')) yield { line: 1, text: 'il file comincia con la firma UTF-8: va salvato in UTF-8 semplice, senza' }
  if (broken) yield { line: broken, text: 'c’è una lettera che non si legge: il file va salvato in UTF-8' }
  if (foreign) yield { line: foreign, text: 'gli a capo non sono quelli di Mac e Linux' }
  if (other) yield { line: 1, text: `le celle sono separate da ${other[1]}: ci vuole il punto e virgola` }
  if (/^\uFEFF?"/.test(first)) yield { line: 1, text: 'le celle sono fra virgolette: vanno tolte' }
}

export const format: readonly FileCheck[] = [{
  group: 'Formato',
  says: 'Gli otto file hanno le colonne previste e nessuna riga rotta. Niente punto e virgola, virgolette, parentesi quadre o spazi doppi nelle celle.',
  * find({ files }) {
    for (const name of FILE_NAMES) {
      const { text, lines, columns } = files[name], wanted: readonly string[] = COLUMNS[name], file = `${name}.csv`, spoiled = [...resaved(text, lines)]
      yield * spoiled.map((problem) => ({ file, ...problem }))
      if (spoiled.length) continue
      for (const column of wanted) if (!columns.includes(column)) yield { file, line: 1, text: `manca la colonna «${column}»` }
      for (const column of columns) if (!wanted.includes(column)) yield { file, line: 1, text: `la colonna «${column}» non è prevista` }
      if (columns.length === wanted.length && columns.some((column, i) => column !== wanted[i])) yield { file, line: 1, text: `le colonne vanno in quest’ordine: ${wanted.join(';')}` }
      if (!text.endsWith('\n')) yield { file, line: lines.length, text: 'dopo l’ultima riga si va a capo' }
      for (const [i, line] of lines.entries()) {
        const cells = line.split(';')
        if (cells.length !== columns.length) yield { file, line: i + 1, text: `ci sono ${cells.length} celle invece di ${columns.length}: un punto e virgola in più o in meno` }
        else for (const [k, cell] of cells.entries()) {
          if (/["'[\]]| {2}/.test(cell) || cell !== cell.trim()) yield { file, line: i + 1, column: columns[k], text: `virgolette, apostrofo dritto, parentesi quadre o spazi di troppo: «${cell}»` }
        }
      }
    }
  },
}, {
  group: 'Formato',
  says: 'Le celle vuote ci sono solo dove non c’è niente da dire.',
  * find({ files }) {
    for (const [file, row] of everyRow(files)) for (const column of files[file].columns) {
      if (row[column] !== '' || MAY_BE_EMPTY[file].includes(column)) continue
      if (!(row.id.startsWith(SIGN) && ['largo', 'profondo'].includes(column))) yield at(file, row, column, 'è vuota')
    }
    for (const row of files.arredi.rows) {
      const empty = (['ambiente', 'ripiani', 'spazio'] as const).filter((column) => row[column] === '')
      if (empty.length === 1 || empty.length === 2) yield at('arredi', row, empty[0], 'è vuota: ambiente, ripiani e spazio ci sono tutti e tre, o nessuno')
    }
  },
}, {
  group: 'Formato',
  says: 'Gli id sono in inglese, in kebab-case, con il prefisso del loro tipo, e nessuno compare due volte in tutto il catalogo.',
  * find({ files }) {
    for (const [file, row] of everyRow(files)) {
      const { id } = row, own = PREFIXES[file]
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) yield at(file, row, 'id', `«${id}» non è in kebab-case: lettere minuscole, cifre e trattini`)
      if (own && !own.some((prefix) => id.startsWith(prefix))) yield at(file, row, 'id', `«${id}» deve cominciare con ${own.join(' o ')}`)
      if (!own && RESERVED.some((prefix) => id.startsWith(prefix))) yield at(file, row, 'id', `«${id}» ha un prefisso riservato ad altre voci`)
    }
    const kits = new Map(files.arredi.rows.map((row) => [row.kit, row]))
    yield * repeated([
      ...[...everyRow(files)].map(([file, row]): [FileName, AnyRow, string, string] => [file, row, 'id', row.id]),
      ...[...kits].map(([kit, row]): [FileName, AnyRow, string, string] => ['arredi', row as unknown as AnyRow, 'kit', kit]),
    ])
  },
}, {
  group: 'Formato',
  says: 'Nessun nome ripetuto, né in italiano né in inglese, dentro lo stesso file. Nessuna etichetta ripetuta.',
  * find({ files }) {
    for (const file of FILE_NAMES) for (const column of ['nome_it', 'nome_en', 'etichetta_it', 'etichetta_en']) {
      if (files[file].columns.includes(column)) yield * repeated(anyRows(files, file).map((row) => [file, row, column, row[column].toLowerCase()]))
    }
  },
}, {
  group: 'Formato',
  says: 'I numeri sono numeri: misure, ripiani, spazio, attrattiva, prezzi e minuti interi per gli arredi e la struttura; due decimali per i prodotti e i materiali; fase da 1 a 5. La fonte è guida, proposta, misto o manuel, e chi ha chiesto Manuel dice quando.',
  * find({ files }) {
    const whole = (text: string): boolean => /^\d+$/.test(text)
    for (const row of files.arredi.rows) {
      for (const column of ['largo', 'profondo', 'prezzo', 'montaggio_minuti', 'attrattiva'] as const) if (!whole(row[column])) yield at('arredi', row, column, `«${row[column]}» non è un numero intero`)
      for (const column of ['ripiani', 'spazio'] as const) if (row.spazio !== '' && !WHOLE.test(row[column])) yield at('arredi', row, column, `«${row[column]}» non è un numero intero da 1 in su`)
      if (!/^\d+\.\d$/.test(row.alto)) yield at('arredi', row, 'alto', `«${row.alto}» non è in metri con un decimale, scritto dopo un punto`)
      for (const column of ['largo', 'prezzo'] as const) if (Number(row[column]) === 0) yield at('arredi', row, column, 'è zero')
    }
    for (const file of ['prodotti', 'materiali'] as const) for (const row of anyRows(files, file)) {
      for (const column of ['costo', 'prezzo']) if (column in row && !/^\d+\.\d\d$/.test(row[column])) yield at(file, row, column, `«${row[column]}» non ha due decimali, scritti dopo un punto`)
      if (!WHOLE.test(row.pezzi_collo)) yield at(file, row, 'pezzi_collo', `«${row.pezzi_collo}» non è un numero intero da 1 in su`)
      if (!decimals(row.ingombro, 2)) yield at(file, row, 'ingombro', `«${row.ingombro}» non è un numero più grande di zero, con al massimo due decimali scritti dopo un punto`)
    }
    for (const row of files.struttura.rows) {
      if (!whole(row.prezzo)) yield at('struttura', row, 'prezzo', `«${row.prezzo}» non è un numero intero`)
      if (!/^[123]$/.test(row.anello)) yield at('struttura', row, 'anello', `«${row.anello}» non è un anello da 1 a 3`)
      if (row.misura.split(',').some((unit) => !['casella', 'bordo', 'pezzo'].includes(unit))) yield at('struttura', row, 'misura', `«${row.misura}» non è casella, bordo o pezzo`)
      if (row.largo + row.profondo === '') continue
      if (!WHOLE.test(row.largo)) yield at('struttura', row, 'largo', `«${row.largo}» non è un numero intero da 1 in su`)
      if (!whole(row.profondo) || (row.profondo === '0') !== (row.misura === 'bordo')) yield at('struttura', row, 'profondo', `«${row.profondo}»: è 0 per ciò che si paga a bordi, e solo per quello`)
    }
    for (const [file, row] of everyRow(files)) {
      if (!/^[1-5]$/.test(row.fase)) yield at(file, row, 'fase', `«${row.fase}» non è una fase da 1 a 5`)
      if (!['guida', 'proposta', 'misto', 'manuel'].includes(row.fonte)) yield at(file, row, 'fonte', `«${row.fonte}» non è guida, proposta, misto o manuel`)
      const dated = /Chiest[oa] da Manuel il \d+ \p{L}+ \d{4}/u.test(row.note ?? '')
      if (dated !== (row.fonte === 'manuel')) yield at(file, row, 'fonte', dated ? 'la nota dice che l’ha chiesto Manuel' : 'la nota deve dire quando l’ha chiesto Manuel: «Chiesto da Manuel il 23 dicembre 2026»')
    }
  },
}, {
  group: 'Formato',
  says: 'Un elenco usa sempre la virgola, senza spazi prima o dopo, e non ripete niente. Un intervallo di codici usa il trattino.',
  * find({ files, furniture }) {
    for (const [file, row] of everyRow(files)) for (const column of LISTS[file] ?? []) {
      const cell = row[column], parts = cell === '' ? [] : cell.split(',')
      if (parts.some((part) => part !== part.trim() || part === '')) yield at(file, row, column, `«${cell}»: fra una cosa e l’altra va solo una virgola`)
      else if (new Set(parts).size !== parts.length) yield at(file, row, column, `«${cell}» ripete qualcosa`)
      else if (column !== 'parti_colorabili' && cell.includes(' ')) yield at(file, row, column, `«${cell}» ha uno spazio`)
      if (!CODE_LISTS.includes(column)) continue
      const found = codes(cell), unknown = found.filter((code) => !furniture.has(code))
      if (unknown.length) yield at(file, row, column, `non c’è nessun arredo ${unknown.join(', ')}`)
      if (found.some((code, i) => i > 0 && code <= found[i - 1])) yield at(file, row, column, `«${cell}»: i codici vanno in ordine, una volta sola`)
    }
  },
}, {
  group: 'Formato',
  says: 'Nella colonna dei dati in più ci sono solo parole conosciute, una volta per voce, ognuna con un valore del suo tipo.',
  * find({ files }) {
    for (const [file, row] of everyRow(files)) {
      const known = WORDS[file]
      if (known) for (const column of file === 'nodi' ? RING_COLUMNS('dati') : ['dati']) {
        const pairs = row[column].split(/\s+/).filter(Boolean)
        if (words(row[column]).size !== pairs.length) yield at(file, row, column, `«${row[column]}»: ogni parola una volta sola, scritta parola=valore`)
        for (const [word, value] of words(row[column])) {
          if (!Object.hasOwn(known, word)) yield at(file, row, column, `la parola «${word}» non è fra quelle di CA-06`)
          else if (!known[word].test(value)) yield at(file, row, column, `«${word}=${value}»: il valore non è del suo tipo`)
        }
      }
    }
  },
}]
