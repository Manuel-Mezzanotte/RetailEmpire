// `npm run saves:freeze`: scrive in tests/saves/ le partite pronte, qualche momento difficile e le misure del catalogo, nel formato di
// adesso. Si lancia una volta sola per formato, prima di cambiarlo: da lì in poi una prova le riapre tutte (docs/tecnica/salvataggi.md, 3).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { frozenGames, frozenMeasures } from './play/frozen'

const folder = path.resolve(import.meta.dirname, '../../tests/saves')
mkdirSync(folder, { recursive: true })
for (const { file, text } of [...frozenGames(), frozenMeasures()]) {
  const place = path.join(folder, file)
  // una partita messa da parte non si riscrive mai: con il codice di oggi direbbe per forza che va tutto bene
  if (existsSync(place)) { console.log(`tests/saves/${file}: c'è già, e resta com'è`); continue }
  writeFileSync(place, text)
  console.log(`tests/saves/${file}: ${(text.length / 1_000).toFixed(1)} kB`)
}
