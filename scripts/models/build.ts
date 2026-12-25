// `npm run models`: fa costruire i modelli a Blender, con i programmi di art/ (docs/tecnica/modelli.md, 2).
//   npm run models                     tutto
//   npm run models -- furniture 001    un arredo; al posto di `furniture` va bene anche la famiglia, `shelf`
//   npm run models -- --style b        uno dei tre stili fra cui si sceglie, in public/models/style-b/
//   npm run models -- shelf 001 --blend    salva anche il file .blend, che non va in git
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'

if (!existsSync(BLENDER)) {
  console.error(`Blender non è in ${BLENDER}: si installa lì, oppure si dice dov'è con la variabile BLENDER.`)
  process.exit(1)
}

const blender = spawn(
  BLENDER,
  ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(ROOT, 'art/build.py'), '--', ...process.argv.slice(2)],
  { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] },
)
// Blender racconta ogni passo dell'esportazione: si tengono solo le righe di art/build.py. Gli errori arrivano dall'altra uscita.
const lines = createInterface({ input: blender.stdout })
lines.on('line', (line) => {
  if (line.startsWith('· ')) console.log(line.slice(2))
})
blender.on('close', (code) => process.exit(code ?? 1))
