// `npm run test:game`: il gioco vero in un Chromium senza finestra. Le prove sono i file `*.game.ts` di tests/, ognuno nella
// cartella della sua officina; aprono le pagine con withPage (tests/setup/browser.ts). Ci sono anche le pagine di sviluppo.
import { aloud } from './commands'
import { withSite } from './site'

process.exitCode = await withSite({ devPages: true }, (url) => {
  console.log(`Il gioco è acceso su ${url}`)
  return aloud(process.execPath, ['--import', 'tsx', '--test', 'tests/**/*.game.ts'], { ...process.env, GAME_URL: url })
})
