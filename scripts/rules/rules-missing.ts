// `npm run rules:missing -- --phase 1`: le regole di quella fase, e delle fasi prima, che non hanno ancora una prova; di ognuna il giro
// e l'officina (docs/TECNICA.md, 9). Con `--all` si ferma se ne resta una. Se i documenti non vanno d'accordo si ferma sempre.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { answer, countMissing, type TextFile } from './missing'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (name: string): TextFile => ({ name, text: readFileSync(path.join(ROOT, name), 'utf8') })
/** I file sotto una cartella, con il percorso dalla radice del progetto, sempre nello stesso ordine. */
const under = (folder: string, wanted: RegExp): TextFile[] =>
  (readdirSync(path.join(ROOT, folder), { recursive: true }) as string[]).filter((name) => wanted.test(name)).sort().map((name) => read(path.join(folder, name)))

const words = process.argv.slice(2), phase = Number(words[words.indexOf('--phase') + 1])
if (!words.includes('--phase') || !Number.isInteger(phase) || phase < 1) {
  console.error('Di quale fase? Per esempio: npm run rules:missing -- --phase 1')
  process.exit(1)
}
const plans = Array.from({ length: phase }, (_, i) => `docs/fasi/fase-${i + 1}-regole.csv`), absent = plans.filter((name) => !existsSync(path.join(ROOT, name)))
if (absent.length) {
  console.error(`Manca ${absent.join(' e ')}: chi costruisce ogni regola lo dice quel file.`)
  process.exit(1)
}

const { text, stop } = answer(countMissing({
  chapters: [...under('docs/progetto', /\.md$/), read('docs/CATALOGO.md')], plans: plans.map(read),
  tests: under('tests', /\.(test|limits|random|game)\.tsx?$/), byEye: under('tests', /(^|\/)by-eye\.json$/), later: under('tests', /(^|\/)later\.json$/),
}), phase, words.includes('--all'))
console.log(text)
if (stop) process.exitCode = 1
