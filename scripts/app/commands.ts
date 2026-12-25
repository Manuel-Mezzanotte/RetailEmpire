// Ciò che hanno in comune i comandi che accendono qualcosa: showcase, test:game, test:limits, world:limits, verify:image.
import { execFile, spawn } from 'node:child_process'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'

export const ROOT = path.resolve(import.meta.dirname, '../..')

// Chi ferma il comando (Ctrl-C, un tempo scaduto) non deve lasciare niente di acceso: ciò che è in corso finisce con un
// errore, e da lì si passa per i `finally`. La seconda volta ci si ferma e basta.
const stop = new AbortController()
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stop.abort(new Error('Interrotto.')))

/** Lancia un comando che di solito non ha niente da dire, e ne ridà l'uscita. Se non riesce si legge tutto. */
export function quietly(what: string, command: string, args: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd: ROOT, env, signal: stop.signal, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (stop.signal.aborted) reject(stop.signal.reason as Error)
      else if (error) reject(new Error(`${what}: non è riuscito.\n${stdout}\n${stderr}`, { cause: error }))
      else resolve(stdout)
    })
  })
}

/** Lancia un comando che scrive nel terminale, e ne ridà il codice d'uscita. */
export function aloud(command: string, args: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: ROOT, env, signal: stop.signal, stdio: 'inherit' })
    child.once('error', reject).once('exit', (code) => resolve(code ?? 1))
  })
}

/** Riprova finché riesce, per mezzo minuto. */
export async function until(what: string, attempt: () => Promise<boolean>): Promise<void> {
  for (const start = Date.now(); !(await attempt()); await setTimeout(100, undefined, { signal: stop.signal })) {
    if (Date.now() - start > 30_000) throw new Error(`${what}: ancora niente dopo 30 secondi.`)
  }
}

/** Il risultato di `work`, o un errore appena qualcuno ferma il comando. */
export function orStopped<T>(work: Promise<T>): Promise<T> {
  const stopped = new Promise<never>((_, reject) => stop.signal.addEventListener('abort', () => reject(stop.signal.reason as Error), { once: true }))
  return Promise.race([work, stopped])
}
