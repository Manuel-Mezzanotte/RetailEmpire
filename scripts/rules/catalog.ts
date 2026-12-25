// `npm run catalog`: legge i CSV di docs/catalogo/, li controlla e scrive ciò che legge il gioco (docs/TECNICA.md, 4).
// `npm run catalog -- --page` riscrive anche le tabelle e le frasi di docs/CATALOGO.md che vengono da quei file.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { CHECKS } from './catalog/checks'
import { FILE_NAMES } from './catalog/csv'
import { explain, inspect } from './catalog/inspect'
import { differences, refreshed } from './catalog/page'
import { PAGE, readSources } from './catalog/read'
import { View } from './catalog/view'
import { fingerprintOf, sourceOf, writeIfChanged } from './catalog/write'

const ROOT = path.resolve(import.meta.dirname, '../..')
const { files, paint, documents } = readSources(ROOT)
let report = inspect(files, paint, documents)

if (process.argv.includes('--page') && documents && report.complete) {
  const page = refreshed(documents.page, differences(documents.page, new View(files, paint, documents), CHECKS))
  if (page === documents.page) console.log('CATALOGO.md: tabelle e frasi sono già quelle dei file.')
  else {
    writeFileSync(path.join(ROOT, PAGE), page)
    console.log('CATALOGO.md: tabelle e frasi riscritte dai file.')
    report = inspect(files, paint, { ...documents, page })
  }
}
if (report.failures.length > 0) {
  console.error(explain(report))
  process.exit(1)
}

const { catalog, passed, skipped } = report, changed = writeIfChanged(path.join(ROOT, 'src/catalog/generated/catalog.ts'), sourceOf(catalog))
const counts = FILE_NAMES.map((file) => `${files[file].rows.length} ${file}`).join(', ')
console.log(`Catalogo ${fingerprintOf(catalog)}, ${changed ? 'nuovo' : 'uguale a prima'}: ${counts}. ${passed} controlli a posto${skipped ? `, ${skipped} saltati: qui non ci sono la guida e i capitoli` : ''}.`)
