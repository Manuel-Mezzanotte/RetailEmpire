// I controlli su docs/CATALOGO.md: la pagina e i file devono dire la stessa cosa.
import { at, inPage, RULES, type Check } from '../check'
import { anyRows, FILE_NAMES, type FileName } from '../csv'
import { differences, wordsIn } from '../page'
import type { Problem } from '../problems'
import { cellsOf } from '../view'

const ANY_FILE = 'Tutti i file'
/** Le pagine della guida che questo documento deve dire dove sono finite. */
const GUIDE_PAGES = pagesOf('20-36, 55, 59, 60, 74, 80-88, 100-104')

/** `29-34, 59` sono sette pagine. */
function pagesOf(text: string): Set<number> {
  const pages = new Set<number>()
  for (const [, from, to = from] of text.matchAll(/(\d+)(?:-(\d+))?/g)) for (let page = Number(from); page <= Number(to); page++) pages.add(page)
  return pages
}
const common = (a: ReadonlySet<number>, b: ReadonlySet<number>): number[] => [...a].filter((page) => b.has(page))
/** «la pagina 20», «le pagine 20 e 21». */
const said = (pages: Iterable<number>): string => [...pages].join(', ')

/** Le righe di una tabella della pagina, senza la testata, con il numero che hanno in un editor. */
function rowsUnder(lines: readonly string[], head: string): { cells: string[]; line: number }[] {
  const start = lines.indexOf(head), rows: { cells: string[]; line: number }[] = []
  if (start < 0) throw new Error(`in CATALOGO.md non trovo più la tabella «${head}»`)
  for (let i = start + 2; lines[i]?.startsWith('|'); i++) rows.push({ cells: cellsOf(lines[i]), line: i + 1 })
  return rows
}
/** I nomi fra accenti gravi della prima cella, divisi per file: ogni gruppo comincia con una riga in grassetto. */
function namesByFile(rows: readonly { cells: string[] }[]): Map<string, Set<string>> {
  const groups = new Map<string, Set<string>>()
  let names = new Set<string>()
  for (const { cells: [first] } of rows) {
    const title = /^\*\*(.+?)\*\*/.exec(first)?.[1]
    if (title) groups.set(title, (names = new Set()))
    else for (const [, name] of first.matchAll(/`([^`]+)`/g)) names.add(name)
  }
  return groups
}

export const page: readonly Check[] = [{
  group: 'Documento',
  says: 'Ogni regola citata nei file e in CATALOGO.md esiste davvero nel suo capitolo.',
  * compare(view, documents) {
    const real = new Set([...documents.chapters.values()].flatMap((text) => [...text.matchAll(/\*\*([A-Z]{2}-E?\d+) ·/g)].map(([, rule]) => rule)))
    const unknown = (text: string): string[] => [...new Set(text.match(RULES) ?? [])].filter((rule) => !real.has(rule))
    for (const file of FILE_NAMES) for (const row of anyRows(view.files, file)) for (const column of view.files[file].columns) {
      for (const rule of unknown(row[column])) yield at(file, row, column, `${rule} non è in nessun capitolo`)
    }
    for (const [i, line] of documents.page.split('\n').entries()) for (const rule of unknown(line)) yield inPage(`${rule} non è in nessun capitolo`, i + 1)
  },
}, {
  group: 'Documento',
  says: 'Le tabelle di CATALOGO.md sono uguali a quelle che si ricavano dai file.',
  compare: (view, documents, all): Problem[] => differences(documents.page, view, all).map(({ problem }) => problem),
}, {
  group: 'Documento',
  says: 'CATALOGO.md non ha buchi nella numerazione, rimandi a regole che non esistono o collegamenti rotti. Spiega ogni colonna degli otto file e ogni parola dei dati in più, e dice dove è finita ogni pagina della guida.',
  * compare(view, documents) {
    const lines = documents.page.split('\n'), defined = lines.flatMap((text, i) => /^\*\*(CA-E?\d+) · /.exec(text)?.slice(1).map((code) => ({ code, line: i + 1 })) ?? [])
    for (const kind of [/^CA-(\d+)$/, /^CA-E(\d+)$/]) {
      const numbers = defined.flatMap(({ code, line }) => kind.exec(code)?.slice(1).map((number) => ({ code, line, number: Number(number) })) ?? []), wrong = numbers.find(({ number }, i) => number !== i + 1)
      if (wrong) yield inPage(`${wrong.code} non viene dopo quella prima: i numeri vanno in fila, senza buchi`, wrong.line)
    }
    const codes = new Set(defined.map(({ code }) => code))
    for (const [i, text] of lines.entries()) {
      for (const code of new Set(text.match(/\bCA-E?\d+\b/g) ?? [])) if (!codes.has(code)) yield inPage(`${code} non esiste`, i + 1)
      for (const [, link] of text.matchAll(/\]\(([^)#]+)\)/g)) if (!documents.exists(link)) yield inPage(`il collegamento a ${link} non porta da nessuna parte`, i + 1)
    }

    const columns = namesByFile(rowsUnder(lines, '| Colonna | Che cosa dice |')), used = namesByFile(rowsUnder(lines, '| Parola | Esempio | In quante voci | Che cosa vuol dire |'))
    for (const file of FILE_NAMES) {
      // delle colonne che si ripetono, una per anello, si spiega la prima
      const real = new Set(view.files[file].columns.map((column) => column.replace(/_\d$/, '_1'))), explained = new Set([...(columns.get(ANY_FILE) ?? []), ...(columns.get(`${file}.csv`) ?? [])])
      for (const column of real) if (!explained.has(column)) yield inPage(`non spiega la colonna «${column}» di ${file}.csv`)
      for (const column of columns.get(`${file}.csv`) ?? []) if (!real.has(column)) yield inPage(`spiega la colonna «${column}», che in ${file}.csv non c’è`)
    }
    for (const file of FILE_NAMES as readonly FileName[]) {
      const real = wordsIn(view, file), explained = used.get(`${file}.csv`) ?? new Set<string>()
      for (const word of real.keys()) if (!explained.has(word)) yield inPage(`non spiega la parola «${word}» di ${file}.csv`)
      for (const word of explained) if (!real.has(word)) yield inPage(`spiega la parola «${word}», che in ${file}.csv non c’è`)
    }
    const told = new Set(rowsUnder(lines, '| Pagina | Regole | Che cosa resta fuori, e perché |').flatMap(({ cells: [first] }) => [...pagesOf(first)])), silent = [...GUIDE_PAGES].filter((number) => !told.has(number))
    if (silent.length) yield inPage(`«Da dove viene» non dice dove sono finite queste pagine della guida: ${said(silent)}`)
  },
}, {
  group: 'Documento',
  says: 'Le pagine della guida scritte accanto a ogni regola e la tabella «Da dove viene» dicono la stessa cosa.',
  * compare(_view, documents) {
    const lines = documents.page.split('\n'), sources = new Map<string, { pages: Set<number>; line: number }>()
    for (const [i, text] of lines.entries()) {
      const [, code, title, rest] = /^\*\*(CA-E?\d+) · (.*?)\*\*(.*)$/.exec(text) ?? []
      if (code === undefined) continue
      // un esempio dice le pagine nel titolo, una regola in fondo
      const where = code.startsWith('CA-E') ? title : rest.slice(Math.max(0, rest.lastIndexOf('`fase')))
      sources.set(code, { pages: pagesOf(/guida ([\d, -]*\d)/.exec(where)?.[1] ?? ''), line: i + 1 })
    }
    const rows = rowsUnder(lines, '| Pagina | Regole | Che cosa resta fuori, e perché |').map(({ cells: [pages, rules], line }) => ({ pages: pagesOf(pages), rules: new Set(rules.match(/CA-E?\d+/g) ?? []), line }))
    const others = pagesOf((lines.findLast((line) => line.startsWith('Altre pagine:')) ?? '').replace('da 4 punti', '')), told = new Set([...rows.flatMap(({ pages }) => [...pages]), ...others])
    for (const { pages, rules, line } of rows) {
      for (const rule of rules) if (common(sources.get(rule)?.pages ?? new Set(), pages).length === 0) yield inPage(`per ${said(pages)} nomina ${rule}, che dice ${said(sources.get(rule)?.pages ?? []) || 'nessuna pagina'}`, line)
      for (const [rule, source] of sources) if (!rules.has(rule) && common(source.pages, pages).length) yield inPage(`${rule} dice ${said(common(source.pages, pages))}, ma la riga di quelle pagine non la nomina`, line)
    }
    for (const [rule, { pages, line }] of sources) {
      const missing = [...pages].filter((number) => !told.has(number))
      if (missing.length) yield inPage(`${rule} dice ${said(missing)}: non sono né nella tabella «Da dove viene» né fra le altre pagine`, line)
    }
  },
}]
