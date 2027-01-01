// Chi viene a fare la spesa: i nomi che usano tutti (docs/tecnica/formati.md, 4). Ogni elenco è nell'ordine della sua tabella, nel capitolo 4.
import type { CatalogId } from './basics'

/** Gli otto profili (CL-04). Abituale si diventa (CL-10), e si aggiunge al profilo che si aveva. */
export const PROFILES = ['student', 'worker', 'family', 'senior', 'wealthy', 'visitor', 'regular', 'techFan'] as const
export type Profile = (typeof PROFILES)[number]

/** Con che cosa si arriva (CL-03): a piedi, in bici, in moto, in auto. */
export const TRAVELS = ['foot', 'bike', 'motorcycle', 'car'] as const
export type Travel = (typeof TRAVELS)[number]

/** Come si porta la spesa (CL-65): a mano, con un cestino, con un carrello. */
export const CARRIERS = ['hand', 'basket', 'cart'] as const
export type Carrier = (typeof CARRIERS)[number]

/** Perché si va via senza comprare (CL-98). A parità vince la prima (CL-97). Le prime due succedono fuori, e chi se ne va così non è mai entrato. */
export const CAUSES = ['parkingFull', 'traffic', 'nothingSold', 'missing', 'price', 'noBags', 'queue', 'blocked', 'tooFar'] as const
export type CauseName = (typeof CAUSES)[number]

/** Un pensiero (CL-130). Il prodotto c'è quando si pensa a quello. Quelli della pulizia arrivano con la fase 3, in fondo. */
export type Thought = Readonly<
  | { is: 'goodPrices'; product: CatalogId }                   // «I prezzi mi sembrano buoni.»: l'ultimo dei tre che ha preso
  | { is: 'tooDear'; product: CatalogId }                      // «Qui costa troppo.»: il prodotto che ha lasciato
  | { is: 'notFound'; product: CatalogId }                     // «Non trovo il latte.»
  | { is: 'nothingSold' }                                      // «Qui non c'è niente che mi serve.»
  | { is: 'longQueue' }                                        // «Questa fila non finisce più.»
  | { is: 'noBags' }                                           // «Qui sono finite le buste.»
  | { is: 'foundAll' }                                         // «Ho trovato tutto.»
  | { is: 'wantsBasket' } | { is: 'wantsCart' }                // «Con un cestino prenderei altro.», «Con un carrello prenderei altro.»
  | { is: 'noPlants' }                                         // «Qui non c'è nemmeno una pianta.»
  | { is: 'noParking' }                                        // «Nemmeno un posto libero.»
>
