// Gli otto file di docs/catalogo/, letti riga per riga (CA-01). Ogni riga ricorda il suo numero: serve a dire dove sta un errore.

/** Le colonne di ogni file, nel loro ordine. Che cosa vogliono dire è in CATALOGO.md. */
export const COLUMNS = {
  arredi: [
    'codice', 'id', 'nome_it', 'nome_en', 'categoria', 'largo', 'profondo', 'alto', 'posa', 'accesso_clienti', 'accesso_addetti', 'ambiente', 'ripiani',
    'spazio', 'attrattiva', 'prezzo', 'montaggio_minuti', 'nodo', 'postazione_di', 'serve_addetto', 'parti_colorabili', 'kit', 'fase', 'fonte', 'dati', 'note',
  ],
  prodotti: [
    'id', 'reparto', 'nome_it', 'nome_en', 'etichetta_it', 'etichetta_en', 'forma', 'colore', 'ambiente', 'ingombro', 'pezzi_collo', 'costo', 'prezzo',
    'richiesta', 'trasporto', 'nodo', 'anello', 'variante', 'tappa', 'fase', 'fonte', 'dati', 'note',
  ],
  materiali: [
    'id', 'nome_it', 'nome_en', 'etichetta_it', 'etichetta_en', 'forma', 'colore', 'ambiente', 'ingombro', 'pezzi_collo', 'costo', 'nodo', 'anello', 'fase',
    'fonte', 'note',
  ],
  reparti: ['id', 'nome_it', 'nome_en', 'tappa', 'fase', 'ambiente', 'arredo_consigliato', 'nodi', 'prodotti', 'varianti', 'fonte', 'note'],
  forme: ['id', 'nome_it', 'nome_en', 'larga_cm', 'profonda_cm', 'alta_cm', 'gruppo', 'prodotti', 'varianti', 'fase', 'arredi_adatti', 'fonte', 'note'],
  ruoli: ['id', 'nome_it', 'nome_en', 'tipo', 'postazione', 'mansioni', 'nodo', 'fase', 'divisa', 'fonte'],
  nodi: [
    'id', 'ramo', 'riga', 'posto', 'nome_it', 'nome_en', 'costi', 'richiede', 'apre_1', 'dati_1', 'testo_1', 'apre_2', 'dati_2', 'testo_2',
    'apre_3', 'dati_3', 'testo_3', 'apre_4', 'dati_4', 'testo_4', 'apre_5', 'dati_5', 'testo_5', 'fase', 'fonte',
  ],
  struttura: ['id', 'nome_it', 'nome_en', 'misura', 'largo', 'profondo', 'prezzo', 'nodo', 'anello', 'fase', 'fonte', 'dati', 'note'],
} as const

export type FileName = keyof typeof COLUMNS
export type Column<F extends FileName> = (typeof COLUMNS)[F][number]

/** Gli otto file, nell'ordine in cui li elenca CATALOGO.md. */
export const FILE_NAMES: readonly FileName[] = ['arredi', 'prodotti', 'materiali', 'reparti', 'forme', 'ruoli', 'nodi', 'struttura']

/** Il numero della riga come lo conta un editor: la 1 è quella dei nomi delle colonne. */
export const LINE: unique symbol = Symbol('line')

/** Una voce: ogni colonna con il suo testo, così com'è scritto. */
export type Row<F extends FileName> = Readonly<Record<Column<F>, string>> & { readonly [LINE]: number }
/** Una voce di un file qualunque, per i controlli che valgono per tutti. */
export type AnyRow = Readonly<Record<string, string>> & { readonly [LINE]: number }

export interface Table<F extends FileName> {
  readonly text: string
  readonly lines: readonly string[]
  readonly columns: readonly string[]
  readonly rows: readonly Row<F>[]
}
export type Files = { readonly [F in FileName]: Table<F> }

export function readTable<F extends FileName>(text: string): Table<F> {
  const lines = text.split('\n')
  if (lines.at(-1) === '') lines.pop()
  const columns = (lines[0] ?? '').split(';')
  const rows: Row<F>[] = []
  lines.forEach((line, i) => {
    if (i === 0 || line === '') return
    const cells = line.split(';')
    const row = Object.fromEntries(columns.map((column, k) => [column, cells[k] ?? '']))
    rows.push({ ...row, [LINE]: i + 1 } as unknown as Row<F>)
  })
  return { text, lines, columns, rows }
}

/** Le righe di un file, guardate come voci qualunque. */
export const anyRows = (files: Files, file: FileName): readonly AnyRow[] => files[file].rows as readonly AnyRow[]

/** `text(file)` ridà il testo di quel file. */
export function readFiles(text: (file: FileName) => string): Files {
  return {
    arredi: readTable(text('arredi')), prodotti: readTable(text('prodotti')), materiali: readTable(text('materiali')), reparti: readTable(text('reparti')),
    forme: readTable(text('forme')), ruoli: readTable(text('ruoli')), nodi: readTable(text('nodi')), struttura: readTable(text('struttura')),
  }
}

// ---------------------------------------------------------------- come sono scritte le celle

/** Un elenco: la virgola, senza spazi. */
export const list = (cell: string): string[] => cell.split(',').filter((x) => x !== '')

/** Un elenco di codici con i suoi intervalli: `108-111,129` sono cinque codici. */
export function codes(cell: string): string[] {
  const found: string[] = []
  for (const part of cell.trim().split(/[ ,]+/)) {
    if (/^\d{3}-\d{3}$/.test(part)) {
      const [from, to] = part.split('-').map(Number)
      for (let i = from; i <= to; i++) found.push(String(i).padStart(3, '0'))
    } else if (part !== '') found.push(part)
  }
  return found
}

/** La colonna dei dati in più, `parola=valore` (CA-06). */
export function words(cell: string): ReadonlyMap<string, string> {
  const found = new Map<string, string>()
  for (const pair of cell.split(/\s+/)) {
    const at = pair.indexOf('=')
    if (at >= 0) found.set(pair.slice(0, at), pair.slice(at + 1))
  }
  return found
}

/**
 * Un numero con i decimali, in interi: `decimals('1.25', 2)` è 125. `null` se non è scritto così, o se ha più decimali di quanti ne restano.
 * Si passa dal testo e non da un numero con la virgola: 1.15 × 100 fa 114,99999999999999.
 */
export function decimals(text: string, digits: number): number | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(text)
  if (!m || (m[2] ?? '').length > digits) return null
  return Number(m[1] + (m[2] ?? '').padEnd(digits, '0'))
}
