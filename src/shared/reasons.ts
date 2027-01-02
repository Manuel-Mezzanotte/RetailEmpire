// La risposta a un comando, e i motivi di un rifiuto (docs/tecnica/formati.md, 3).
import type { CatalogId, Cents, Id, Named, Time } from './basics'
import type { Keeps } from './catalog'
import type { IndoorUse } from './commands'
import type { Remedy } from './notices'
import type { ShopNameProblem } from './shop-name'

/** `made` è l'id della cosa nata: l'arredo comprato, l'ordine inviato; o il numero della stanza nuova (CO-24). Un comando rifiutato non ha cambiato niente (ME-102). */
export type Reply = Readonly<{ ok: true; made?: Id } | { ok: false; why: Reason }>

/** Un codice che non ha dati. */
type NoData = Readonly<Record<never, never>>

/** Ciò che serve a un arredo per stare lì, nell'ordine della riga 6 di CO-54. Nella fase 1 non serve ancora nessuno. */
export type Support =
  | 'wall' | 'window' | 'entrance' | 'checkout' | 'shelf' | 'table' | 'backTable' | 'desk' | 'anyTop'
  | 'aboveCheckout' | 'aboveFresh' | 'lane' | 'roadIn' | 'roadOut'

/** Ogni codice con i suoi dati: chi scrive la frase non può usarne uno che non c'è. Nei dati un arredo è sempre un `Named`. */
export interface Reasons {
  // la posa: CO-54, nell'ordine in cui si controlla
  readonly 'place.notYours': NoData
  readonly 'place.wrongRoom': { readonly needs: 'sales' | 'back' | 'backGround' | 'outside' | 'inside' | 'dockWall' | 'dockClear' }
  readonly 'place.noFloor': NoData
  readonly 'place.taken': { readonly by: Named | 'dock' | 'column' }
  readonly 'place.wallBetween': NoData
  readonly 'place.needsSupport': { readonly support: Support }
  readonly 'place.doorBlocked': NoData
  readonly 'place.landingBlocked': { readonly furniture: Named }
  /** `side`: da che lato manca la fila libera; `around` se si usa da tutti i lati, e non ne resta nemmeno uno (CO-47). */
  readonly 'place.noFront': { readonly furniture: Named; readonly side: 'front' | 'back' | 'around'; readonly others: number }
  readonly 'place.closesWay': { readonly to: Named | 'entrance' | 'dock'; readonly others: number }
  /** Una cassa con davanti la stessa casella di un'altra: le file comincerebbero tutte e due da lì (CL-91). `furniture`: l'altra. */
  readonly 'place.linesMeet': { readonly furniture: Named }
  readonly 'place.truckBlocked': NoData
  readonly 'place.carBlocked': { readonly furniture: Named }
  readonly 'place.tooMany': { readonly max: number }
  // per ogni comando
  readonly 'money.short': { readonly missing: Cents }                          // CO-54, 14; ME-102; SO-14
  readonly 'cost.changed': { readonly now: Cents }                             // SC-07
  readonly gone: NoData                                                        // la cosa non c'è più
  readonly notReady: { readonly furniture: Named }                             // CO-63: non è ancora montato
  readonly impossible: NoData                                                  // ciò che il tablet non dovrebbe mai mandare: non ha una frase
  // struttura, spostamenti e vendite: CO-80
  readonly 'wall.needsOuter': NoData
  readonly 'wall.tooShort': NoData
  readonly 'wall.closesBuilding': NoData
  readonly 'wall.lastEntrance': NoData
  readonly 'wall.same': { readonly piece: CatalogId }
  /** Il pezzo di muro da togliere prima. `door`, se è «Ingresso o portone»: quale dei due è (CO-127). */
  readonly 'wall.first': { readonly piece: CatalogId; readonly door?: 'entrance' | 'loading' }
  readonly 'lot.apart': NoData                                                 // CO-15: nessun lato in comune con il proprio lotto
  readonly 'room.apart': NoData                                                // CO-24: le caselle nuove non fanno un pezzo solo con la stanza che cresce
  readonly 'building.apart': NoData                                            // CO-24: le prime di una stanza nuova non toccano l'edificio
  readonly 'building.already': NoData
  readonly 'building.notEmpty': NoData
  readonly 'building.splits': NoData
  readonly 'room.customers': NoData                                            // CO-28
  readonly 'room.cannotHold': { readonly use: IndoorUse; readonly furniture: Named }   // CO-28
  readonly 'dock.needsDoor': NoData                                            // CO-37
  readonly 'paint.outdoors': NoData                                             // CO-115: fuori si dipingono solo i muri
  readonly 'use.busy': NoData
  readonly 'use.queue': NoData
  readonly 'sell.onTheWay': NoData
  readonly 'sell.lastCheckout': NoData
  readonly 'sell.noRoom': { readonly units: number }
  readonly 'sell.neededAt': { readonly at: Time }                              // l'ora della consegna (ME-33)
  readonly 'sell.holds': { readonly furniture: Named }
  // merce: ME-102
  readonly 'order.noRoom': { readonly crates: number; readonly fits: number }
  readonly 'shelf.neededAt': { readonly at: Time }
  readonly 'shelf.wrongShape': { readonly product: CatalogId }
  readonly 'shelf.needs': { readonly keeps: Exclude<Keeps, 'normal'> }
  readonly 'shelf.only': { readonly keeps: Exclude<Keeps, 'normal'> }
  readonly 'shelf.tooBig': NoData
  readonly 'shelf.tooTall': NoData
  readonly 'restock.full': NoData
  readonly 'restock.nothing': { readonly product: CatalogId; readonly arrives?: Time }   // `arrives` se è in viaggio
  readonly 'restock.aboard': { readonly product: CatalogId }                   // è arrivata, ma aspetta sul camion che si liberi un posto (ME-35)
  /** Nel retro non c'è uno scaffale pronto fatto per quel prodotto: `keeps` dice quale serve. Viene prima di `takeBack.noRoom`. */
  readonly 'rack.needed': { readonly product: CatalogId; readonly keeps: Keeps }
  readonly 'takeBack.noRoom': { readonly units: number }
  readonly 'takeBack.nothing': NoData
  readonly 'store.nothing': NoData
  readonly 'putBack.nothing': NoData
  /** Un numero della scorta fuori misura (ME-69): `which` dice quale, e gli altri due fin dove può andare adesso. */
  readonly 'stock.range': { readonly which: 'min' | 'max'; readonly from: number; readonly to: number }
  // la lista dei lavori: PA-128
  readonly 'work.listed': NoData                                               // si scrive sul pulsante, al posto del suo nome (SC-58)
  readonly 'work.full': NoData
  // strada, apertura e salto
  readonly 'walk.noWay': NoData                                                // PA-38
  readonly 'open.nothing': NoData                                              // PA-127: mancano la cassa e le buste
  readonly 'open.noCheckout': NoData                                           // PA-64
  readonly 'open.noBags': Remedy                                               // PA-127: come si fa ad averne in una cassa
  readonly 'skip.open': NoData                                                 // PA-85, come le quattro qui sotto
  readonly 'skip.noOpening': NoData
  readonly 'skip.always': NoData
  readonly 'skip.passed': NoData                                               // PA-78: l'ora del salto è già passata
  readonly 'skip.closing': { readonly customers: number }
  // il nome del negozio: PA-19
  readonly 'name.malformed': { readonly is: Exclude<ShopNameProblem, object> }  // `empty` e `short`: chi scrive non ha ancora finito
  readonly 'name.notOnSign': { readonly signs: readonly string[] }             // i caratteri che sull'insegna non ci sono, ognuno una volta: al massimo `MOST_SIGNS`
  // prezzi
  readonly 'price.range': { readonly min: Cents; readonly max: Cents }         // SO-04
}
export type ReasonCode = keyof Reasons
export type Reason = { readonly [C in ReasonCode]: Readonly<{ code: C }> & Reasons[C] }[ReasonCode]
