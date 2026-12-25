// `npm run catalog`: legge i CSV di docs/catalogo/, li controlla e scrive ciò che legge il gioco (docs/TECNICA.md, 4).
// `npm run catalog -- --page` riscrive anche le tabelle di docs/CATALOGO.md che vengono da quei file.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { PaintNames } from '../../src/shared/models'
import { CHECKS } from './catalog/checks'
import { FILE_NAMES, readFiles } from './catalog/csv'
import { explain, inspect } from './catalog/inspect'
import { differences, refreshed } from './catalog/page'
import { View, type Documents } from './catalog/view'
import { fingerprintOf, sourceOf, writeIfChanged } from './catalog/write'

const ROOT = path.resolve(import.meta.dirname, '../..'), PAGE = 'docs/CATALOGO.md', CHAPTERS = 'docs/progetto'
const read = (file: string): string => readFileSync(path.join(ROOT, file), 'utf8')
/** Nell'immagine di Docker c'è solo docs/catalogo: gli altri controlli sono già passati qui, prima di mandarla. */
const readDocuments = (): Documents | undefined => existsSync(path.join(ROOT, PAGE)) ? {
  guide: read('docs/guida/guida.txt'), page: read(PAGE), exists: (file) => existsSync(path.join(ROOT, 'docs', file)),
  chapters: new Map(readdirSync(path.join(ROOT, CHAPTERS)).filter((name) => name.endsWith('.md')).map((name) => [name, read(`${CHAPTERS}/${name}`)])),
} : undefined

const files = readFiles((file) => read(`docs/catalogo/${file}.csv`)), paint = JSON.parse(read('src/shared/paint-names.json')) as PaintNames
let documents = readDocuments(), report = inspect(files, paint, documents)

if (process.argv.includes('--page') && documents && report.complete) {
  const page = refreshed(documents.page, differences(documents.page, new View(files, paint, documents), CHECKS))
  if (page !== documents.page) {
    writeFileSync(path.join(ROOT, PAGE), page)
    console.log('CATALOGO.md: tabelle e frasi riscritte dai file.')
    documents = { ...documents, page }
    report = inspect(files, paint, documents)
  } else console.log('CATALOGO.md: tabelle e frasi sono già quelle dei file.')
}
if (report.failures.length > 0) {
  console.error(explain(report))
  process.exit(1)
}

const { catalog, passed, skipped } = report, changed = writeIfChanged(path.join(ROOT, 'src/catalog/generated/catalog.ts'), sourceOf(catalog))
const counts = FILE_NAMES.map((file) => `${files[file].rows.length} ${file}`).join(', ')
console.log(`Catalogo ${fingerprintOf(catalog)}, ${changed ? 'nuovo' : 'uguale a prima'}: ${counts}. ${passed} controlli a posto${skipped ? `, ${skipped} saltati: qui non ci sono la guida e i capitoli` : ''}.`)
