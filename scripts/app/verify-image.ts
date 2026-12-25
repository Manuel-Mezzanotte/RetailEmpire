// `npm run verify:image`: costruisce le immagini come farà il mini PC, prepara un database vuoto, accende il sito e lo prova
// (docs/TECNICA.md, 13). Alla fine non resta acceso niente, nemmeno se qualcosa va storto o se lo si ferma a metà.
// A fine fase si lancia con `-- --phase 1 --all`: prima di costruire si ferma se manca ancora un modello o una prova.
//
// Per aggiungere una parte (un account che nasce, una partita salvata e riletta) basta un file `*.game.ts` in tests/server:
// quelle prove girano con test:game e anche qui, contro l'immagine. Per questo lì non si aprono le pagine di sviluppo.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { interrupted, main, quietly, ROOT, until } from './commands'
import { copyName, copySettings } from './copies'
import { refuseBusyPort } from './site'

const options = process.argv.slice(2)
const copy = copyName(ROOT)
const port = Number(copySettings(copy).START_PORT)
const address = `http://localhost:${port}`

// un nome per copia: due copie possono provare insieme, e chi ricomincia dopo un giro ucciso a metà ritrova e toglie il suo
const NAME = `retail-empire-${copy}-image`
const [database, migrations, site] = ['database', 'migrations', 'site'].map((part) => `${NAME}-${part}`)
const IMAGES = { maintenance: `${NAME}:maintenance`, runtime: `${NAME}:runtime` }

/** Toglie i contenitori, la rete e le immagini di questo comando: solo per nome, e solo i suoi. */
function remove(): void {
  spawnSync('docker', ['rm', '--force', '--volumes', database, migrations, site])
  spawnSync('docker', ['network', 'rm', NAME])
  spawnSync('docker', ['image', 'rm', '--force', ...Object.values(IMAGES)])
}

function leftovers(): string[] {
  const list = (...args: string[]) => spawnSync('docker', args, { encoding: 'utf8' }).stdout.trim()
  return [
    list('ps', '--all', '--filter', `name=^/${NAME}`, '--format', '{{.Names}}'),
    list('network', 'ls', '--filter', `name=^${NAME}$`, '--format', '{{.Name}}'),
    list('image', 'ls', '--filter', `reference=${NAME}`, '--format', '{{.Repository}}:{{.Tag}}'),
  ].filter(Boolean)
}

/** Toglie tutto, e si ferma se è rimasto qualcosa. */
async function clean(): Promise<void> {
  remove()
  // fermato a metà, Docker finisce lo stesso ciò che gli si era chiesto, e un contenitore può nascere dopo la pulizia: per tre secondi si riguarda
  for (const start = Date.now(); interrupted() && Date.now() - start < 3_000; await wait(250)) if (leftovers().length) remove()
  const left = leftovers()
  if (left.length) throw new Error(`È rimasto qualcosa: ${left.join(', ')}`)
}

/** Le password viaggiano nell'ambiente, e a Docker si dice solo il nome: così non si leggono fra i programmi accesi. */
const password = randomBytes(24).toString('base64url')
const env: NodeJS.ProcessEnv = {
  ...process.env,
  POSTGRES_DB: 'retail_empire',
  POSTGRES_USER: 'retail_empire',
  POSTGRES_PASSWORD: password,
  DATABASE_URL: `postgresql://retail_empire:${password}@${database}:5432/retail_empire`,
  BETTER_AUTH_SECRET: randomBytes(32).toString('base64url'),
  BETTER_AUTH_URL: address,
  COOKIE_PREFIX: NAME,
  // apposta non UTC, come sul mini PC
  TZ: 'Europe/Rome',
}
const pass = (...names: string[]) => names.flatMap((name) => ['--env', name])
const docker = (what: string, ...args: string[]) => quietly(what, 'docker', args, env)

/** Tutte le pagine di sviluppo che ci sono, e sempre la prima partita pronta. */
function devPages(): string[] {
  const written = globSync('src/app/dev/**/page.*', { cwd: ROOT }).map((file) => `/${path.dirname(path.relative('src/app', file))}`)
  return [...new Set(['/dev/ready/first-day', ...written.map((page) => page.replace(/\[[^\]]+\]+/g, 'first-day'))])]
}

const STEPS: Array<[what: string, run: () => Promise<unknown>]> = [
  ['Il sito è costruito', async () => {
    const version = (await quietly('Leggere il commit', 'git', ['rev-parse', 'HEAD'])).slice(0, 7)
    for (const [target, tag] of Object.entries(IMAGES)) {
      await docker('Costruire l’immagine', 'build', '--progress', 'plain', '--build-arg', `NEXT_PUBLIC_BUILD=${version}`, '--target', target, '--tag', tag, '.')
    }
  }],
  ['Il database vuoto è acceso', async () => {
    const image = /image: (postgres:\S+)/.exec(readFileSync(path.join(ROOT, 'compose.yaml'), 'utf8'))![1]
    await docker('Creare la rete', 'network', 'create', NAME)
    await docker('Accendere il database', 'run', '--detach', '--name', database, '--network', NAME, '--tmpfs', '/var/lib/postgresql', ...pass('POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'TZ'), image)
    // da 127.0.0.1: mentre si prepara, PostgreSQL risponde solo dall'interno, e poi si riaccende
    await until('Il database', async () => spawnSync('docker', ['exec', database, 'pg_isready', '-h', '127.0.0.1', '-U', 'retail_empire']).status === 0)
  }],
  ['Le migrazioni sono applicate', () => docker('Applicare le migrazioni', 'run', '--name', migrations, '--network', NAME, ...pass('DATABASE_URL', 'TZ'), IMAGES.maintenance)],
  ['Il sito è acceso e risponde', async () => {
    // come sul mini PC: non scrive su disco, non può diventare un altro utente
    await docker('Accendere il sito', 'run', '--detach', '--name', site, '--network', NAME, '--publish', `127.0.0.1:${port}:3000`,
      '--read-only', '--tmpfs', '/tmp', '--tmpfs', '/app/.next/cache:uid=1000,gid=1000,mode=0700', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true',
      ...pass('DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'COOKIE_PREFIX', 'TZ'), IMAGES.runtime)
    await until('/api/health', async () => {
      const response = await fetch(`${address}/api/health`).catch(() => null)
      return response?.status === 200 && ((await response.json()) as { status?: string }).status === 'ok'
    })
  }],
  ['Le pagine di sviluppo non ci sono', async () => {
    for (const page of devPages()) {
      const { status } = await fetch(address + page)
      if (status !== 404) throw new Error(`${page} risponde ${status}, e doveva dire «non trovato».`)
    }
  }],
  ['Dentro non ci sono file privati, e il sito non è root', async () => {
    const found = await docker('Cercare i file privati', 'exec', site, 'sh', '-c', 'find / -xdev -name ".env*" -print; if [ "$(id -u)" = 0 ]; then echo root; fi')
    if (found.trim()) throw new Error(`Nell’immagine del sito c’è: ${found.trim()}`)
  }],
  ['Le prove del sito passano nel browser', () => quietly('Le prove nel browser', process.execPath, ['--import', 'tsx', '--test', 'tests/server/**/*.game.ts'], { ...process.env, GAME_URL: address })],
]

await main(async () => {
  if (options.length) for (const name of ['models:check', 'rules:missing']) await quietly(`npm run ${name}`, 'npm', ['run', name, '--', ...options])
  await quietly('Docker', 'docker', ['version'])
  remove()
  await refuseBusyPort(port)
  try {
    for (const [what, run] of STEPS) {
      const start = Date.now()
      await run()
      console.log(`✔ ${what} · ${((Date.now() - start) / 1000).toFixed(1).replace('.', ',')} s`)
    }
  } catch (error) {
    const log = spawnSync('docker', ['logs', '--tail', '50', site], { encoding: 'utf8' })
    if (log.status === 0 && !interrupted()) console.error(`Ultime righe del sito:\n${log.stdout}${log.stderr}`)
    throw error
  } finally {
    await clean()
  }
  console.log('\nL’immagine è a posto, e non è rimasto acceso niente.')
})
