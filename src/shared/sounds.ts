// I suoni (docs/tecnica/formati.md, 11): l'elenco di AS-119 e la porta di `src/audio`.
import type { PerMille } from './basics'

/** I suoni della fase 1, nell'ordine di AS-119. Quelli delle altre fasi si aggiungono in fondo. */
export const SOUNDS = [
  'button', 'tablet', 'place', 'denied', 'truck', 'crate', 'build', 'ready', 'construction', 'shelf', 'coolerDoor',
  'entranceDoor', 'steps', 'scanner', 'sale', 'shopOpen', 'shopClose', 'chatter', 'warning', 'urgent', 'levelUp',
] as const
export type SoundName = (typeof SOUNDS)[number]

/** I volumi che chi gioca regola uno per uno (AS-110), nell'ordine in cui si leggono: generale, musica, avvisi, casse, porta, passi, voci, scaffali e lavori, fuori, pulsanti. */
export const VOLUMES = ['all', 'music', 'notices', 'tills', 'door', 'steps', 'voices', 'work', 'outside', 'buttons'] as const
export type VolumeName = (typeof VOLUMES)[number]
/** Ognuno da 0 a 100. */
export type Volumes = Readonly<Record<VolumeName, number>>

/**
 * Gli avvisi `sound` li manda la vista (negozio-3d.md, 7.8), uno per ogni contatto, nel fotogramma in cui si vede; `near` è solo quanto è vicino al
 * centro dello schermo, senza l'altezza della telecamera. `button`, `tablet`, `warning`, `urgent` e `levelUp` li manda la pagina, `chatter` nasce da `ears`.
 */
export interface Sounds {
  wake(): void                                                                     // al primo clic o tasto: prima il browser non fa sentire niente (AS-117)
  play(name: SoundName, near?: PerMille, side?: number): void                      // near e side solo per ciò che si vede nel negozio: sono quelli dell'avviso `sound`
  ears(distance: number, customers: number): void                                  // il brusio e i suoni di fuori: ciò che dice l'avviso `ears`
  volumes(v: Volumes): void                                                        // da 0 a 100 (AS-110)
  sample(which: VolumeName): void                                                  // quando si lascia la barra di un volume lo si sente, anche in pausa (SC-155)
  hush(what: 'none' | 'half' | 'shop' | 'all'): void                               // AS-116: niente; tablet o manuale aperti; pausa; pagina nascosta o salto
}
