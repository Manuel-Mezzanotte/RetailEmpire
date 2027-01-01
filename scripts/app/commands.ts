// Ciò che hanno in comune i comandi che accendono qualcosa: showcase, test:game, test:limits, world:limits, verify:image.
import { spawn, type ChildProcess } from 'node:child_process'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

export const ROOT = path.resolve(import.meta.dirname, '../..')

// Chi ferma il comando (Ctrl-C, un tempo scaduto) non deve lasciare niente di acceso: ciò che è in corso finisce con un
// errore, e da lì si passa per i `finally`. Un Ctrl-C solo arriva due volte, dal terminale e poi ripetuto da npm: dalla seconda
// in poi non si fa niente, se no il comando morirebbe mentre sta chiudendo.
const stop = new AbortController()
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop.abort(new Error('Interrotto.')))
export const interrupted = (): boolean => stop.signal.aborted

/** Un comando intero: `run` ridà il codice d'uscita, se non è zero. Fermato a metà, dice una riga sola quando è tutto chiuso. */
export async function main(run: () => Promise<number | void>): Promise<void> {
  try {
    process.exitCode = (await run()) ?? 0
  } catch (error) {
    // `wait` lo dice a modo suo, con un AbortError; ogni altro errore non viene da chi ha fermato il comando, e si legge tutto
    if (!interrupted() || (error !== stop.signal.reason && (error as Error).name !== 'AbortError')) throw error
    console.error('Interrotto: ciò che avevo acceso è di nuovo spento.')
    process.exitCode = 130
  }
}

/**
 * Ferma un programma acceso in un gruppo suo (`detached`), con tutti quelli nati da lui: da solo lascerebbe acceso, per esempio, il
 * browser di ogni file di prove. Prima si chiede; a chi dopo cinque secondi c'è ancora non si chiede più.
 */
export async function endGroup({ pid }: ChildProcess): Promise<void> {
  if (!pid) return
  /** Manda un segnale a tutto il gruppo; zero non fa niente, e dice solo se c'è ancora qualcuno. */
  const send = (signal: NodeJS.Signals | 0): boolean => {
    try {
      return process.kill(-pid, signal)
    } catch (error) {
      return (error as NodeJS.ErrnoException).code !== 'ESRCH'
    }
  }
  const start = Date.now()
  for (let there = send('SIGINT'); there; there = send(Date.now() - start > 5_000 ? 'SIGKILL' : 0)) {
    if (Date.now() - start > 10_000) throw new Error(`Il programma ${pid} non si ferma.`)
    await wait(50)
  }
}

type Hear = (text: string, where: 'stdout' | 'stderr') => void
/**
 * Lancia un programma in un gruppo suo, dà a `hear` ciò che scrive e ne ridà il codice d'uscita. Se qualcuno ferma il comando chiude tutto il
 * gruppo, senza più ascoltarlo, e poi finisce con un errore.
 */
async function launch(command: string, args: readonly string[], env: NodeJS.ProcessEnv, hear: Hear): Promise<number> {
  stop.signal.throwIfAborted()
  const child = spawn(command, args, { cwd: ROOT, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const where of ['stdout', 'stderr'] as const) child[where].setEncoding('utf8').on('data', (text: string) => { if (!interrupted()) hear(text, where) })
  let ending: Promise<void> | undefined
  const end = () => { ending = endGroup(child) }
  stop.signal.addEventListener('abort', end)
  try {
    const code = await new Promise<number | null>((resolve, reject) => child.once('error', reject).once('close', resolve))
    await ending
    stop.signal.throwIfAborted()
    return code ?? 1
  } finally {
    stop.signal.removeEventListener('abort', end)
  }
}

/** Lancia un comando che di solito non ha niente da dire, e ne ridà l'uscita. Se non riesce si legge tutto. */
export async function quietly(what: string, command: string, args: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<string> {
  const said = { stdout: '', stderr: '' }
  const code = await launch(command, args, env, (text, where) => (said[where] += text))
  if (code !== 0) throw new Error(`${what}: non è riuscito.\n${said.stdout}\n${said.stderr}`)
  return said.stdout
}

/** Lancia un comando che scrive nel terminale, e ne ridà il codice d'uscita. */
export function aloud(command: string, args: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  return launch(command, args, { ...env, ...(process.stdout.isTTY && { FORCE_COLOR: '1' }) }, (text, where) => process[where].write(text))
}

/** Riprova finché riesce, per mezzo minuto. */
export async function until(what: string, attempt: () => Promise<boolean>): Promise<void> {
  for (const start = Date.now(); !(await attempt()); await wait(100, undefined, { signal: stop.signal })) {
    if (Date.now() - start > 30_000) throw new Error(`${what}: ancora niente dopo 30 secondi.`)
  }
}

/** Il risultato di `work`. Se qualcuno ferma il comando gli si lascia il tempo di chiudere da sé ciò che ha aperto, e poi non lo si aspetta più. */
export async function orStopped<T>(work: Promise<T>): Promise<T> {
  const { promise: late, reject } = Promise.withResolvers<never>()
  let timer: NodeJS.Timeout | undefined
  const hurry = () => { timer = setTimeout(() => reject(stop.signal.reason as Error), 10_000) }
  stop.signal.addEventListener('abort', hurry)
  try {
    return await Promise.race([work, late])
  } finally {
    stop.signal.removeEventListener('abort', hurry)
    clearTimeout(timer)
  }
}
