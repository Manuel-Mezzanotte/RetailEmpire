// Chi ferma a metà un comando che accende qualcosa non lascia acceso niente, e legge una riga sola (scripts/app/commands.ts).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { text } from 'node:stream/consumers'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { ROOT } from '../../scripts/app/commands'

const COMMANDS = JSON.stringify(new URL('../../scripts/app/commands.ts', import.meta.url).href)
/** Un programma che ne accende un altro, come fa ogni file di prove con il suo browser. Fermandolo ci mette un attimo. */
const PARENT = `
  const { pid } = require('node:child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  process.on('SIGINT', () => { console.error('una pagina di errori'); setTimeout(() => process.exit(1), 300) })
  console.log(process.pid, pid)
  setInterval(() => {}, 1000)`

test('un comando fermato a metà chiude ciò che ha acceso, anche i programmi nati da quelli, e dice una riga sola', async () => {
  const program = `import { aloud, main } from ${COMMANDS}; await main(() => aloud(process.execPath, ['-e', ${JSON.stringify(PARENT)}]))`
  const command = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', program], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
  const ended = once(command, 'exit'), said = text(command.stderr), [line] = (await once(createInterface(command.stdout), 'line')) as [string]
  const pids = line.split(' ').map(Number)
  try {
    assert.equal(pids.length, 2)
    for (const pid of pids) assert.ok(process.kill(pid, 0), 'il programma non è acceso')
    // un Ctrl-C solo arriva due volte, dal terminale e poi ripetuto da npm
    command.kill('SIGINT')
    await wait(100)
    command.kill('SIGINT')
    assert.deepEqual(await ended, [130, null])
    assert.equal(await said, 'Interrotto: ciò che avevo acceso è di nuovo spento.\n')
    for (const pid of pids) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' }, `il numero ${pid} è ancora acceso`)
  } finally {
    // se la prova cade non lascia in giro i suoi programmi: sono tutti nello stesso gruppo
    try { process.kill(-pids[0], 'SIGKILL') } catch (error) { assert.equal((error as NodeJS.ErrnoException).code, 'ESRCH') }
  }
})
