// Chi ascolta su una porta di questo Mac, e da quale cartella lavora: così un comando ferma solo ciò che è suo (docs/TECNICA.md, 17).
import { spawnSync } from 'node:child_process'
import { until } from './commands'

interface Listener {
  readonly pid: number
  /** La cartella da cui lavora; vuota se non si può leggere, per esempio se è di un altro utente del Mac. */
  readonly folder: string
}

function lsof(...args: string[]): string[] {
  const { error, stdout } = spawnSync('lsof', ['-nP', ...args], { encoding: 'utf8' })
  if (error) throw new Error('Non si riesce a sapere chi usa una porta: manca lsof.', { cause: error })
  return stdout.split('\n').filter(Boolean)
}

/** I programmi che ascoltano su una porta. Possono essere due, uno su 127.0.0.1 e uno su ::1. */
export function listenersOn(port: number): Listener[] {
  return lsof('-t', `-iTCP:${port}`, '-sTCP:LISTEN').map((pid) => ({
    pid: Number(pid),
    folder: lsof('-a', '-p', pid, '-d', 'cwd', '-Fn').find((line) => line.startsWith('n'))?.slice(1) ?? '',
  }))
}

/** Chi ascolta su quella porta, se lavora in `folder`. Se c'è anche un altro programma ci si ferma qui, dicendo quale. */
export function onlyFrom(folder: string, port: number): Listener[] {
  const listeners = listenersOn(port), stranger = listeners.find((one) => one.folder !== folder)
  if (stranger) {
    throw new Error(`La porta ${port} la usa un altro programma, il numero ${stranger.pid}, che lavora in ${stranger.folder || 'una cartella che non si può leggere'}. Resta acceso: se è tuo, fermalo tu e riprova.`)
  }
  return listeners
}

/** Ferma dal loro numero i programmi che ascoltano su quella porta, solo se lavorano in `folder`. Ridà i loro numeri. */
export async function stopOwn(folder: string, port: number): Promise<number[]> {
  const own = onlyFrom(folder, port).map(({ pid }) => pid)
  for (const pid of own) process.kill(pid, 'SIGTERM')
  await until(`Fermare il numero ${own.join(' e ')}`, () => Promise.resolve(listenersOn(port).length === 0))
  return own
}
