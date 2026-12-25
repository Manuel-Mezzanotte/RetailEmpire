// `npm run dev` e `npm start`: leggono il .env di questa copia e danno la porta a Next.js, che da solo non la prende da lì
// (docs/TECNICA.md, 17). Il primo è il sito in sviluppo, il secondo il sito costruito, quello che accendono le prove.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const mode = process.argv[2]
if (mode !== 'dev' && mode !== 'start') {
  console.error('Si lancia con `npm run dev` o con `npm start`.')
  process.exit(1)
}
if (existsSync('.env')) process.loadEnvFile('.env')
// senza .env, cioè prima di `npm run setup`, valgono le porte della cartella principale
const port = mode === 'dev' ? (process.env.DEV_PORT ?? '3010') : (process.env.START_PORT ?? '3011')

// il catalogo letto dal gioco non sta in git: si rifà da solo (docs/TECNICA.md, 4)
if (mode === 'dev') {
  const catalog = spawnSync(process.execPath, ['scripts/app/run.mjs', '--if-present', 'scripts/rules/catalog.ts'], { stdio: 'inherit' })
  if (catalog.status !== 0) process.exit(catalog.status ?? 1)
}

const site = spawn(process.execPath, ['node_modules/next/dist/bin/next', mode, '--hostname', 'localhost', '--port', port], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
})
// si ferma dal suo numero: chi chiude questo programma chiude anche Next
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => site.kill(signal))
site.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
