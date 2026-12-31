// I suoni (docs/tecnica/formati.md, 11): l'elenco di AS-119, da dove si ascolta e la porta di `src/audio`.

/** I suoni della fase 1. Quelli delle altre fasi si aggiungono in fondo. */
export const SOUNDS = [
  'shopOpen', 'shopClose', 'entranceDoor', 'scanner', 'sale', 'warning', 'urgent', 'levelUp', 'truckArrive', 'truckLeave', 'place', 'denied', 'build', 'ready',
] as const
export type SoundName = (typeof SOUNDS)[number]
/** Il brusio: poca gente e tanta (AS-112). Nessuno li chiede: chi riproduce i suoni li fa crescere da sé, da quante persone gli dice `ears`. */
export const CROWDS = ['crowdFew', 'crowdMany'] as const
export type CrowdName = (typeof CROWDS)[number]

/** I volumi che chi gioca regola uno per uno (AS-110), nell'ordine in cui si leggono: generale, casse, porta, avvisi, lavori, fuori, gente, musica. */
export const VOLUMES = ['all', 'tills', 'door', 'notices', 'work', 'outside', 'people', 'music'] as const
export type VolumeName = (typeof VOLUMES)[number]
/** Ognuno da 0 a 100. */
export type Volumes = Readonly<Record<VolumeName, number>>

/** Un punto del negozio, in metri. */
export interface Spot { readonly x: number; readonly z: number }
/** Da dove si ascolta: il punto che si guarda, a quanti metri è la telecamera e da che parte sta, e quanti clienti ci sono lì intorno (entro `REACH`). */
export interface Ears extends Spot { readonly distance: number; readonly turn: number; readonly people: number }

/** A quanti metri dal punto che si guarda un suono non si sente più. */
export const REACH = 10
/** La telecamera: da qui si sente tutto, e da qui in su niente. La seconda è la distanza normale (AS-111). */
const LOW = 4, HIGH = 28
const part = (value: number): number => Math.min(1, Math.max(0, value))
/** Quanto resta di ciò che è vicino quando la telecamera sale, da 1 a 0. */
export const fromAbove = (distance: number): number => part((HIGH - distance) / (HIGH - LOW))
/** Quanto si sente ciò che nasce in un punto, da 0 a 1: sempre meno salendo, e sempre meno spostandosi (AS-111). A cinque metri di lato poco più di metà. */
export function nearness(at: Spot, { x, z, distance }: Pick<Ears, 'x' | 'z' | 'distance'>): number {
  const east = at.x - x, south = at.z - z, aside = part(1 - (east * east + south * south) / (REACH * REACH))
  return fromAbove(distance) * aside * aside
}

/** A che secondo di `truckArrive` finisce la frenata: il suono parte in modo che cada quando il camion si ferma. */
export const TRUCK_BRAKES = 7.2
/** A che secondo di `truckLeave` il motore non si sente più: il suono parte in modo che cada quando il camion ha finito la retromarcia e se ne va. */
export const TRUCK_FADES = 7.5

/**
 * Gli avvisi `sound` ed `ears` li manda la vista (negozio-3d.md, 7.8). `warning`, `urgent` e `levelUp` li manda la pagina.
 */
export interface Sounds {
  wake(): void                                                                     // al primo clic o tasto: prima il browser non fa sentire niente (AS-117)
  play(name: SoundName, at?: Spot | null, from?: number): void                     // at: dove nasce; senza, si sente uguale da ovunque. from: da che secondo del suono si comincia
  ears(ears: Ears): void                                                           // da dove si guarda e quanta gente c'è lì: ciò che dice l'avviso `ears`
  volumes(v: Volumes): void                                                        // da 0 a 100 (AS-110)
  sample(which: VolumeName): void                                                  // quando si lascia la barra di un volume lo si sente, anche in pausa (SC-155)
  hush(what: 'none' | 'half' | 'shop' | 'all'): void                               // AS-116: niente; tablet o manuale aperti; pausa; pagina nascosta o salto
}
