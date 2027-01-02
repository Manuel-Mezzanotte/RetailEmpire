// Tutto ciò che il giocatore può fare (docs/tecnica/formati.md, 2).
import type { CatalogId, Cell, Cents, Edge, Id, Place, Portion, Tint } from './basics'

export type Command = Readonly<
  // tempo e apertura
  | { do: 'time.pause'; on: boolean }                                          // PA-43
  | { do: 'time.skip'; before: 0 | 30 | 60 | 180 }                             // PA-78: minuti prima dell'apertura
  | { do: 'shop.open' } | { do: 'shop.close' }                                 // PA-62
  | { do: 'shop.hours'; week: readonly (readonly Opening[])[] }                // PA-57, 66: sette giorni, dal lunedì
  | { do: 'shop.name'; name: string }                                          // PA-26, SC-64: com'è scritto, lo mettono a posto le regole
  | { do: 'shop.colors'; main: Tint; second: Tint }                            // SC-64
  // costruire
  | { do: 'furniture.buy'; model: CatalogId; place: Place; cost: Cents }       // CO-42
  | { do: 'furniture.move'; furniture: Id; place: Place }                      // CO-60, 64, 65
  | { do: 'furniture.sell'; furniture: Id; value: Cents }                      // CO-70
  | { do: 'furniture.replace'; furniture: Id; model: CatalogId; place: Place; cost: Cents; value: Cents }   // CO-78: value è quanto torna del vecchio, ed entra per primo
  // muri e colori. `becomes`: che cosa diventano una sala e un retro che così si uniscono (CO-27); se non si uniscono non c'è
  | { do: 'wall.put'; piece: CatalogId; at: Edge; cost: Cents; value: Cents }  // CO-128: cost è il pezzo nuovo, value quanto torna del vecchio
  | { do: 'wall.move'; from: Edge; to: Edge; becomes?: IndoorUse }             // CO-33
  | { do: 'wall.remove'; at: Edge; value: Cents; becomes?: IndoorUse }         // CO-30, 35
  | { do: 'paint'; spots: readonly PaintSpot[]; tint: Tint | null }            // CO-112, 115; null: il colore di partenza
  // terreni, edificio, stanze, scarico (fase 2). I numeri di terreni e stanze sono quelli di `StructureLook`
  | { do: 'lot.buy'; lot: number; cost: Cents }                                // CO-15
  | { do: 'building.grow'; portion: Portion; at: Cell; room: number | IndoorUse; cost: Cents; value: Cents }   // CO-23, 24: la stanza che cresce, o una nuova di quell'uso; value: quanto torna del marciapiede coperto
  | { do: 'building.shrink'; portion: Portion; at: Cell; value: Cents }        // CO-34
  | { do: 'room.use'; room: number; use: IndoorUse }                           // CO-28
  | { do: 'dock.move'; place: Place }                                          // CO-37: il fronte guarda via dal muro del retro
  | { do: 'truckWay.remove' }                                                  // CO-87: il passaggio iniziale, tutto intero; non torna niente
  // merce
  | { do: 'goods.order'; lines: readonly OrderLine[]; cost: Cents }            // ME-22
  | { do: 'shelf.assign'; furniture: Id; shelves: readonly number[]; product: CatalogId | null }
  | { do: 'price.set'; product: CatalogId; price: Cents }                      // SO-02
  | { do: 'stock.limits'; product: CatalogId; min: number; max: number }       // ME-68: quanti pezzi tenere in magazzino
  // il proprietario
  | { do: 'owner.go'; to: Cell }                                               // PA-31; se è occupata, si va lì accanto (regole.md, 8)
  | { do: 'owner.work'; work: OwnerWork }                                      // SC-58: se è occupato va in fondo alla lista (PA-32)
  | { do: 'owner.sort'; task: Id; before: Id | null }                          // PA-128: davanti a quell'incarico; null: in fondo
  | { do: 'owner.drop'; task: Id }                                             // la ✕ (SC-231)
  | { do: 'owner.stop' }                                                       // «Fermati»: svuota la lista
  // avvisi
  | { do: 'notice.read'; notices: readonly Id[] }                              // SC-126
>

export type OwnerWork = Readonly<
  | { kind: 'build'; furniture: Id }                                           // «Monta»
  | { kind: 'restock'; furniture: Id; shelves: readonly number[] }             // «Rifornisci»
  | { kind: 'restockProduct'; product: CatalogId }                             // «Rifornisci tutti» (ME-53)
  | { kind: 'takeBack'; furniture: Id; shelves: readonly number[] }            // «Riporta in magazzino»
  | { kind: 'putBack' }                                                        // «Rimetti a posto», ciò che ha in mano (ME-65)
  | { kind: 'store' }                                                          // «Porta in magazzino», dallo scarico
  | { kind: 'serve'; station: Id }                                             // «Servi»: una cassa; dalla fase 3, con «Segui», anche le casse automatiche
>

/** L'uso di una stanza dell'edificio (CO-11). Lo scarico è all'aperto, e non lo cambia. */
export type IndoorUse = 'sales' | 'back'

export interface Opening { readonly from: number; readonly to: number }        // minuti dalle 00:00: 480 e 1200
export interface OrderLine { readonly product: CatalogId; readonly crates: number }
/** Che cosa si dipinge. Fasce, cornici e arredi si aggiungono con la 4. */
export type PaintSpot =
  | { readonly floor: Cell }                                                   // una casella di pavimento
  | { readonly wall: Edge; readonly side: 0 | 1 }                              // un lato di un muro: 0 quello a nord o a ovest
  | { readonly room: Cell; readonly all: 'floor' | 'walls' }                   // tutta la stanza in cui sta questa casella; con 'walls' e una casella all'aperto, tutto l'esterno (CO-115)
