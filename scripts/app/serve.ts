// `npm run dev` e `npm start`: leggono il .env di questa copia e danno la porta a Next.js, che da solo non la prende da lì
// (docs/TECNICA.md, 17). Il primo è il sito in sviluppo; il secondo è il sito costruito, quello che accendono le prove.
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync } from 'node:fs'

const mode = process.argv[2]
if (mode !== 'dev' && mode !== 'start') fail('Si lancia con `npm run dev` o con `npm start`.')
if (existsSync('.env')) process.loadEnvFile('.env')
// senza .env, cioè prima di `npm run setup`, valgono le porte della cartella principale
const port = mode === 'dev' ? (process.env.DEV_PORT ?? '3010') : (process.env.START_PORT ?? '3011')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

/** Il programma da accendere, con ciò che gli serve già a posto. */
function program(): string[] {
  const next = ['node_modules/next/dist/bin/next', mode, '--hostname', 'localhost', '--port', port]
  if (mode === 'dev') {
    // il catalogo letto dal gioco non sta in git: si rifà da solo (docs/TECNICA.md, 4)
    const catalog = spawnSync(process.execPath, ['scripts/app/run.mjs', '--if-present', 'scripts/rules/catalog.ts'], { stdio: 'inherit' })
    return catalog.status === 0 ? next : process.exit(catalog.status ?? 1)
  }
  if (!existsSync('.next/required-server-files.json')) fail('Il gioco non è ancora costruito: npm run build.')
  const { config } = JSON.parse(readFileSync('.next/required-server-files.json', 'utf8')) as { config: { output?: string } }
  const standalone = config.output === 'standalone'
  // con le pagine di sviluppo si costruisce e si accende allo stesso modo (docs/TECNICA.md, 12)
  if (standalone === (process.env.DEV_PAGES === '1')) {
    fail(standalone ? 'Il gioco è costruito senza le pagine di sviluppo: DEV_PAGES=1 npm run build.' : 'Il gioco è costruito con le pagine di sviluppo: DEV_PAGES=1 npm start, oppure npm run build.')
  }
  if (!standalone) return next
  // lo stesso programma dell'immagine Docker, con accanto gli stessi file
  for (const folder of ['public', '.next/static', '.next/models']) {
    if (existsSync(folder)) cpSync(folder, `.next/standalone/${folder}`, { recursive: true })
  }
  return ['.next/standalone/server.js']
}

const site = spawn(process.execPath, program(), {
  stdio: 'inherit',
  // l'indirizzo per l'accesso contiene la porta, e nel .env c'è quello del sito in sviluppo
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', PORT: port, HOSTNAME: 'localhost', BETTER_AUTH_URL: `http://localhost:${port}` },
})
// si ferma dal suo numero: chi chiude questo programma chiude anche il sito
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => site.kill(signal))
site.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
