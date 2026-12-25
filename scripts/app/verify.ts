// `npm run verify`: le prove di ogni consegna, in fila (docs/TECNICA.md, 9). Vanno tutte fino in fondo, anche se una non
// passa: così in un giro solo si vede tutto ciò che c'è da sistemare. Di quelle che passano si legge solo quanto durano.
import { spawnSync } from 'node:child_process'

/** La fase in cui si è: la cambia chi fa le basi di quella dopo. */
const PHASE = '1'
const COMMANDS = [['check'], ['test'], ['test:server'], ['models:check'], ['test:limits'], ['rules:missing', '--', '--phase', PHASE]]

const failed: string[] = []
for (const [name, ...options] of COMMANDS) {
  const start = Date.now()
  const { status, stdout, stderr } = spawnSync('npm', ['run', name, ...options], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const seconds = ((Date.now() - start) / 1000).toFixed(1).replace('.', ',')
  if (status === 0) {
    console.log(`✔ npm run ${name} · ${seconds} s`)
    continue
  }
  failed.push(name)
  console.error(`✖ npm run ${name} · ${seconds} s\n${stdout}\n${stderr}`)
}
if (failed.length) console.error(`\nNon passano: ${failed.join(', ')}.`)
else console.log('\nTutto a posto.')
process.exitCode = failed.length ? 1 : 0
