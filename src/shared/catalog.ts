// Le voci del catalogo (docs/tecnica/formati.md, 8). Le scrive `npm run catalog` in `src/catalog/generated/`; che cosa vuol dire ogni colonna è in CATALOGO.md.
import type { CatalogId, Cents, Size } from './basics'

export interface Names { readonly it: string; readonly en: string }
export type Phase = 1 | 2 | 3 | 4 | 5
export type Keeps = 'normal' | 'cold' | 'frozen'
export type Sides = 'none' | 'front' | 'back' | 'both' | 'all'                       // nessuno, fronte, retro, due-lati, tutti
export type Measures = readonly [width: number, depth: number, height: number]       // millimetri
/** `line` è la sua riga nel CSV, come la conta un editor. Serve solo a mostrare un elenco nell'ordine in cui è scritto (SC-77). */
export interface Entry { readonly id: CatalogId; readonly name: Names; readonly phase: Phase; readonly line: number }
/** Ciò che si compra. `node` e `ring` dicono che cosa lo apre; 'start' è la partenza. */
export interface ForSale extends Entry { readonly price: Cents; readonly node: CatalogId | 'start'; readonly ring: number }

/** arredi.csv */
export interface FurnitureModel extends ForSale {
  readonly code: string; readonly category: string                                   // '017', 'refrigeration'
  readonly width: number; readonly depth: number; readonly height: number            // caselle, caselle, millimetri
  readonly stands: 'floor' | 'wall' | 'ceiling' | 'onTop' | 'flat' | 'passage' | 'outdoor' | 'yard'   // CA-08, nello stesso ordine
  readonly customers: Sides; readonly staff: Sides                                   // da che lato si usa
  readonly keeps: Keeps | null                                                       // null: non tiene merce
  readonly shelves: number; readonly space: Size                                     // quanti ripiani, e lo spazio di ognuno
  readonly appeal: number; readonly buildMinutes: number
  readonly stationOf: CatalogId | null; readonly needsStaff: boolean
  readonly paintable: readonly string[]; readonly kit: CatalogId                     // i nomi inglesi di src/shared/paint-names.json
  readonly data: FurnitureData
}
/** Le parole della colonna `dati` di arredi.csv (CA-06): ciò che riguarda solo alcune voci. */
export interface FurnitureData {
  readonly standsOn?: readonly CatalogId[]                                           // su: ciò che può reggerlo, anche un pezzo di struttura
  readonly mustTouch?: readonly CatalogId[]                                          // tocca
  readonly clearance?: number                                                        // luce, in millimetri; se manca l'altezza non conta (ME-103)
  readonly swingDoors?: readonly number[]                                            // ante-girevoli: i ripiani dietro un'anta che gira
  readonly spots?: number                                                            // posti: quante persone insieme
  readonly terminals?: number                                                        // terminali
  readonly crates?: number                                                           // colli
  readonly pricePerFloor?: Cents                                                     // prezzo-piano: per ogni piano oltre i primi due
  readonly baskets?: number; readonly carts?: number                                 // cestini, carrelli
  readonly medium?: { readonly width: number; readonly carts: number; readonly price: Cents }   // media-largo, media-carrelli, media-prezzo
  readonly lightRadius?: number                                                      // raggio, in caselle
  readonly season?: Season                                                           // stagione
  readonly cars?: number; readonly motorcycles?: number; readonly bikes?: number     // auto, moto, bici
  readonly decorOnly?: true                                                          // scena (CA-19)
}
export type Season = 'winter' | 'spring' | 'summer' | 'autumn' | 'all'
/** Ciò che arriva in colli e si posa su un ripiano, che si venda o no. */
export interface Goods extends Entry {
  readonly label: Names                                                              // la scritta sulla confezione, o sul collo
  readonly shape: CatalogId; readonly color: string; readonly keeps: Keeps
  readonly size: Size; readonly crate: number; readonly cost: Cents                  // ingombro di un pezzo; pezzi in un collo
  readonly node: CatalogId | 'start'; readonly ring: number
}
/** prodotti.csv */
export interface ProductModel extends Goods, ForSale {
  readonly department: CatalogId
  readonly demand: 'high' | 'medium' | 'low'
  readonly carried: 'hand' | 'basket' | 'cart' | 'bulky'                             // mano, cestino, carrello, ingombrante
  readonly variant: boolean; readonly stage: number
  readonly data: ProductData
}
/** Le parole della colonna `dati` di prodotti.csv. */
export interface ProductData {
  readonly similar?: CatalogId                                                       // simili: il gruppo che si può sostituire a vicenda (CA-28)
  readonly impulse?: true                                                            // impulso: si compra anche senza averlo in lista
  readonly measures?: Measures                                                       // misure: quelle vere, se non sono quelle della forma
}
/** materiali.csv: ciò che il negozio usa e non vende (CA-42). Non ha un prezzo, e non sta in un reparto. */
export interface SupplyModel extends Goods { readonly department: null }
/** Un prodotto o un materiale. Quale dei due è lo dice `department`. */
export type GoodsModel = ProductModel | SupplyModel
/** forme.csv. Le misure valgono per i prodotti che non hanno le loro (CA-27). */
export interface ShapeModel extends Entry {
  readonly measures: Measures; readonly group: 'pack' | 'fresh' | 'object'           // confezione, fresco, oggetto
  readonly fitsIn: readonly CatalogId[]                                              // `arredi_adatti`
}
/** reparti.csv */
export interface DepartmentModel extends Entry {
  readonly stage: number; readonly keeps: Keeps
  readonly suggested: readonly CatalogId[]; readonly nodes: readonly (CatalogId | 'start')[]
}
/** struttura.csv: muri, porte, piani, scale, tetti, insegne, terreni (CA-39). */
export interface StructurePiece extends ForSale {                                    // il prezzo è di una casella, o di tutto il pezzo anche se è largo due bordi
  readonly paidBy: readonly ('cell' | 'edge' | 'piece')[]                            // colonna `misura`; i rivestimenti ne hanno due
  readonly width: number | null; readonly depth: number | null                       // in bordi o in caselle; null le insegne, larghe quanto il nome (AS-45)
  readonly data: { readonly pricePerFloor?: Cents }                                  // l'ascensore: per ogni piano oltre i primi due
}
/** nodi.csv. Si usa dalla fase 3; prima basta sapere se un nodo è aperto (TECNICA.md, 4). */
export interface TreeNodeModel extends Entry {
  readonly branch: string; readonly row: number; readonly place: number; readonly requires: readonly CatalogId[]
  readonly rings: readonly {
    readonly cost: number; readonly phase: Phase; readonly opens: readonly CatalogId[]
    readonly needs: readonly (readonly { readonly node: CatalogId; readonly ring: number }[])[]   // `serve`: servono tutti i gruppi, di ogni gruppo basta un nodo
  }[]
}
/** ruoli.csv, dalla fase 3. */
export interface RoleModel extends Entry { readonly kind: 'works' | 'decides'; readonly stations: readonly CatalogId[]; readonly node: CatalogId }
