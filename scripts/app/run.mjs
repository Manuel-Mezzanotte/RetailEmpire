// Lancia il file di un comando, scritto da un'altra officina. Finché quel file non c'è lo dice e finisce con un errore, al
// posto della pila di chiamate di Node; con --if-present invece va avanti. Serve solo durante le basi della fase 1.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const [, , ...words] = process.argv
const optional = words[0] === '--if-present'
if (optional) words.shift()
const [file, ...rest] = words

if (!existsSync(file)) {
  if (optional) process.exit(0)
  console.error(`Questo comando non c'è ancora: manca ${file}, lo scrive l'officina di quella cartella (docs/TECNICA.md, 3).`)
  process.exit(1)
}
const result = spawnSync(process.execPath, ['--import', 'tsx', file, ...rest], { stdio: 'inherit' })
if (result.error) throw result.error
process.exit(result.status ?? 1)
