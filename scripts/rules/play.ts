// `npm run play`: una partita nel terminale, con gli stessi comandi del tablet (docs/TECNICA.md, 11). Serve a chi costruisce le regole.
//   npm run play                       la partita pronta first-day, con le regole vere
//   npm run play -- first-fridge       un'altra partita pronta
//   npm run play -- --rules stand-in   il negozio finto, che va da solo
//   npm run play -- --case caso.json   rifà un caso fino all'errore (docs/TECNICA.md, 8)
// Le righe arrivano anche da un altro programma: echo "+10" | npm run play
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { openReady, READY } from '../../src/ready'
import { readCase, replayCase } from './play/case'
import { fakeGame, realGame } from './play/game'
import { Session } from './play/session'

const { values, positionals: [name = 'first-day'] } = parseArgs({ options: { case: { type: 'string' }, rules: { type: 'string' } }, allowPositionals: true })
const write = (text: string): void => console.log(text)

/** Una riga per volta, finché ce ne sono. */
async function talk(session: Session): Promise<void> {
  const lines = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY, prompt: '> ' })
  write('\nCon «aiuto» si leggono i comandi, con «esci» si chiude.')
  lines.prompt()
  for await (const line of lines) {
    // da un altro programma le righe non si vedono: si riscrivono, così si capisce a che cosa si risponde
    if (!process.stdin.isTTY) write(line)
    if (!session.line(line)) break
    lines.prompt()
  }
  lines.close()
}

if (values.case !== undefined) replayCase(readCase(readFileSync(values.case, 'utf8')), write)
else if (values.rules === 'stand-in') await talk(new Session(fakeGame(), write))
else if (values.rules !== undefined) throw new Error(`--rules ${values.rules}: ci sono solo quelle vere, senza dire niente, e stand-in`)
else if (!READY.some((ready) => ready.name === name)) throw new Error(`la partita pronta «${name}» non c’è. Ci sono: ${READY.map((ready) => ready.name).join(', ')}`)
else await talk(new Session(realGame(openReady(name)), write))
