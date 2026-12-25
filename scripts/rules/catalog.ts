// `npm run catalog`: legge i CSV di docs/catalogo/, li controlla e scrive ciò che legge il gioco (docs/TECNICA.md, 4).
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { PaintNames } from '../../src/shared/models'
import { FILE_NAMES, readFiles } from './catalog/csv'
import { show } from './catalog/problems'
import { transform } from './catalog/transform'
import { fingerprintOf, sourceOf, writeIfChanged } from './catalog/write'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (file: string): string => readFileSync(path.join(ROOT, file), 'utf8')

const files = readFiles((file) => read(`docs/catalogo/${file}.csv`))
const { catalog, problems } = transform(files, JSON.parse(read('src/shared/paint-names.json')) as PaintNames)
if (problems.length > 0) {
  console.error(`Catalogo: ${problems.length === 1 ? 'c’è un errore' : `ci sono ${problems.length} errori`}. Finché non si correggono il gioco resta con quello di prima.`)
  for (const problem of problems) console.error(`- ${show(problem)}`)
  process.exit(1)
}
const changed = writeIfChanged(path.join(ROOT, 'src/catalog/generated/catalog.ts'), sourceOf(catalog))
const counts = FILE_NAMES.map((file) => `${files[file].rows.length} ${file}`).join(', ')
console.log(`Catalogo ${fingerprintOf(catalog)}, ${changed ? 'nuovo' : 'uguale a prima'}: ${counts}.`)
