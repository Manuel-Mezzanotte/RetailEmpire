// `npm run saves:freeze`: scrive ogni partita pronta nel formato di adesso, in tests/saves/. Si lancia prima di cambiare il formato dei
// salvataggi: da lì in poi la prova delle conversioni le riapre tutte (docs/tecnica/salvataggi.md, 5).
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { frozenGames } from './play/frozen'

const folder = path.resolve(import.meta.dirname, '../../tests/saves')
mkdirSync(folder, { recursive: true })
for (const { file, text } of frozenGames()) {
  writeFileSync(path.join(folder, file), text)
  console.log(`tests/saves/${file}: ${(text.length / 1_000).toFixed(1)} kB`)
}
