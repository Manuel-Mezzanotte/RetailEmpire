// Lancia Blender senza finestra su un programma di art/ (docs/tecnica/modelli.md, 2).
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { ROOT } from './catalog'

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'

/** Dice con che numero è finito: zero se è andato tutto bene. */
export function blender(program: string, words: readonly string[]): Promise<number> {
  if (!existsSync(BLENDER)) {
    console.error(`Blender non è in ${BLENDER}: si installa lì, oppure si dice dov'è con la variabile BLENDER.`)
    return Promise.resolve(1)
  }
  const running = spawn(
    BLENDER,
    ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(ROOT, 'art', program), '--', ...words],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  // Blender racconta ogni suo passo: si tengono solo le righe dei programmi di art/. Gli errori arrivano dall'altra uscita.
  createInterface({ input: running.stdout }).on('line', (line) => {
    if (line.startsWith('· ')) console.log(line.slice(2))
  })
  return new Promise((done) => running.on('close', (code) => done(code ?? 1)))
}
