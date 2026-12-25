// `npm run test:game`: il gioco vero in un Chromium senza finestra. Le prove sono i file `*.game.ts` di tests/, ognuno nella
// cartella della sua officina; aprono le pagine con withPage (tests/setup/browser.ts). Ci sono anche le pagine di sviluppo.
import { spawn } from 'node:child_process'
import { withSite } from './site'

process.exitCode = await withSite({ devPages: true }, (url) => {
  console.log(`Il gioco è acceso su ${url}`)
  const tests = spawn(process.execPath, ['--import', 'tsx', '--test', 'tests/**/*.game.ts'], { stdio: 'inherit', env: { ...process.env, GAME_URL: url } })
  return new Promise<number>((resolve) => tests.once('exit', (code) => resolve(code ?? 1)))
})
