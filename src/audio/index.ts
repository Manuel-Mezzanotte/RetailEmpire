// La porta dei suoni: createSounds (docs/tecnica/formati.md, 11).
import type { Sounds } from '../shared/sounds'
import { createSpeaker, type SoundsHow } from './speaker'

/**
 * Tutti i suoni del gioco. Chi li collega chiama `wake` a ogni clic o tasto e gira qui gli avvisi `sound` ed `ears` del negozio.
 * Il resto, cioè chi si sente, quanto e quando, lo decidono i suoni da soli. `how` serve solo a `/dev/sounds`.
 */
export const createSounds = (how: SoundsHow = {}): Sounds => createSpeaker(how)
export { DOOR, type Proposal } from './door'
export { FIRST_VOLUMES, NO_VOLUMES, turnVolume, volumesFrom } from './volumes'
