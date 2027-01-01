// Il negozio che si vede dietro le pagine d'ingresso (SC-21): lo riempie, lo apre, e ne scrive il salvataggio. Lo legge `npm run entry:photo`.
import { READY, replay } from '../../src/ready'
import { advance, apply, createGame, pack } from '../../src/rules'

/** Il negozio è a destra e a sinistra c'è solo prato: lì stanno il nome del gioco e i pulsanti. */
const CAMERA = { x: 49.545, z: 72.078, floor: 0, distance: 24.736, turn: 0.29155 }
/** Da quanto è aperto quando lo si fotografa: dentro c'è già gente. */
const OPEN_FOR = 22_000

const full = READY.find(({ name }) => name === 'full-plan')
if (!full) throw new Error('partite pronte: «full-plan» non c\'è')
const game = createGame({ ...full.start, main: 24, second: 25, avatar: 0 })
replay(game, full.moves)
if (!apply(game, { do: 'shop.open' }).ok) throw new Error('il negozio di prova non si apre')
advance(game, game.now + OPEN_FOR)
process.stdout.write(JSON.stringify({ ...pack(game), page: { camera: CAMERA } }))
