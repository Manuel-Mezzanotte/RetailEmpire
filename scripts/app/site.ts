// Costruisce il gioco, lo accende per una prova e lo spegne alla fine. Lo usano test:game, test:limits e world:limits.
// Il sito ha un database usa e getta, vuoto ogni volta: una prova non tocca mai la partita di chi sviluppa.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import pg from 'pg'
import { ROOT, orStopped, quietly, until } from './commands'

const answers = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = net.connect(port, 'localhost')
    socket.once('connect', () => (socket.destroy(), resolve(true)))
    socket.once('error', () => resolve(false))
  })

/** Due siti sulla stessa porta: le prove parlerebbero con quello sbagliato. */
export async function refuseBusyPort(port: number): Promise<void> {
  if (await answers(port)) throw new Error(`La porta ${port} è occupata: c'è già un sito acceso, spegnilo e riprova.`)
}

async function withThrowawayDatabase<T>(env: NodeJS.ProcessEnv, run: (url: string) => Promise<T>): Promise<T> {
  if (!env.DATABASE_URL) throw new Error('Manca il .env di questa copia: npm run setup')
  const url = new URL(env.DATABASE_URL)
  const name = `retail_empire_check_${randomBytes(4).toString('hex')}`
  const server = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 5_000 })
  await server.connect().catch((cause: unknown) => {
    throw new Error('Il database di questa copia è spento: npm run setup', { cause })
  })
  try {
    await server.query(`CREATE DATABASE ${name}`)
    url.pathname = `/${name}`
    await quietly('Preparare il database della prova', 'node_modules/.bin/prisma', ['migrate', 'deploy'], { ...env, DATABASE_URL: url.href, CHECKPOINT_DISABLE: '1' })
    return await run(url.href)
  } finally {
    await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
    await server.end()
  }
}

/**
 * Accende il gioco costruito, sulla seconda porta di questa copia, e dà a `run` il suo indirizzo. Con `devPages` ci sono
 * anche le pagine di sviluppo; senza, è quello che va nell'immagine. Si costruisce ogni volta: una costruzione vecchia
 * proverebbe il codice di prima.
 */
export async function withSite<T>({ devPages }: { devPages: boolean }, run: (url: string) => Promise<T>): Promise<T> {
  if (existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'))
  const env: NodeJS.ProcessEnv = { ...process.env, DEV_PAGES: devPages ? '1' : '' }
  const port = Number(env.START_PORT ?? 3011)
  await refuseBusyPort(port)
  await quietly('Costruire il gioco', 'npm', ['run', 'build:check'], env)

  return withThrowawayDatabase(env, async (databaseUrl) => {
    // un gruppo suo: alla fine si spegne tutto ciò che è nato da qui, e solo quello
    const site = spawn(process.execPath, ['--import', 'tsx', 'scripts/app/serve.ts', 'start'], { cwd: ROOT, env: { ...env, DATABASE_URL: databaseUrl }, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
    let said = ''
    for (const stream of [site.stdout, site.stderr]) stream.on('data', (data: Buffer) => (said += data.toString()))
    const gone = new Promise<void>((resolve) => site.once('exit', () => resolve()))
    const kill = (signal: NodeJS.Signals) => {
      if (site.pid && site.exitCode === null && site.signalCode === null) process.kill(-site.pid, signal)
    }
    try {
      await until('Accendere il sito', async () => {
        if (site.exitCode !== null) throw new Error(`Il sito si è spento da solo.\n${said}`)
        return answers(port)
      })
      return await orStopped(run(`http://localhost:${port}`))
    } finally {
      kill('SIGTERM')
      const force = setTimeout(() => kill('SIGKILL'), 5_000)
      await gone
      clearTimeout(force)
    }
  })
}
