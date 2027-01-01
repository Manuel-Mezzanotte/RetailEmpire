// Una voce di motions.json (docs/tecnica/formati.md, 10). Le voci le scrivono i Modelli: modelli.md, 8.6. Le parti di un gesto vanno da 0 a 1.
import type { Phase } from './catalog'

export interface Motion {
  readonly seconds: number; readonly phase: Phase
  readonly times: 'loop' | 'many' | 'once'                                 // di continuo, più volte, una sola
  readonly touch?: number; readonly canStopAt?: number                     // quando la mano tocca; da dove si può interrompere
  readonly height?: number                                                 // a che altezza da terra si ferma il palmo, in metri
  readonly footDown?: readonly [number, number]; readonly stride?: number  // chi cammina: quando un piede è a terra; i metri di un ciclo
  readonly repeat?: readonly [number, number]                              // dietro un'anta: la parte che si ripete
  readonly door?: readonly [number, number, number, number]                // l'anta comincia ad aprirsi, è aperta, comincia a chiudersi, è chiusa
}
