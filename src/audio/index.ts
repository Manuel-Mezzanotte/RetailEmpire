// La porta dei suoni: createSounds (docs/tecnica/formati.md, 11).
import { createSpeaker, type SoundsHow, type Speaker } from './speaker'

/**
 * Tutti i suoni del gioco. Chi li collega chiama `warmUp` mentre la pagina si apre e `wake` a ogni clic o tasto, e gira qui gli avvisi `sound` ed `ears` del negozio.
 * Il resto, cioè chi si sente, quanto e quando, lo decidono i suoni da soli. `how` serve solo a `/dev/sounds`.
 */
export const createSounds = (how: SoundsHow = {}): Speaker => createSpeaker(how)
export type { Speaker } from './speaker'
export { FIRST_VOLUMES, NO_VOLUMES, turnVolume, volumesFrom } from './volumes'
