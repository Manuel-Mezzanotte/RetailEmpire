// Il messaggio alla vista: dieci volte al secondo, solo le novità (docs/tecnica/formati.md, 4). Perché è fatto così: negozio-3d.md, 7.
import type { CatalogId, Cell, Cents, Edge, Id, Named, PerMille, Place, Slot, Time, Tint } from './basics'
import type { Profile, Travel } from './visitors'

export interface Frame {
  readonly step: number            // cresce di uno: se ne manca uno, la vista chiede lo stato completo
  readonly now: Time               // l'ora del negozio alla fine del passo
  readonly pace: number            // 1 di solito; meno se il computer è lento (PA-41)
  readonly paused: boolean
  readonly segments: ArrayBuffer   // i tratti, 32 byte l'uno: passa di mano senza essere copiato, e poi torna indietro
  readonly count: number           // quanti tratti: valgono i primi `count`, il resto del blocco è avanzo di un messaggio vecchio
  readonly changes: readonly Change[]
}

// ---------------------------------------------------------------- i tratti

/** Che cosa fa una persona. Un numero usato non cambia più: i nuovi si aggiungono in fondo. */
export const ACTION = {
  idle: 0, walk: 1, run: 2, wait: 3,       // wait: in fila alla cassa
  take: 4, stock: 5, crate: 6,             // un cliente prende; si sistema un ripiano; si alza o si posa un collo, o si toglie la merce da un ripiano in sala
  build: 7, scan: 8, pay: 9, miss: 10,     // miss: l'avrebbe preso, ma manca o costa troppo (AS-97)
  drive: 11,                               // camion, automobili, moto e biciclette
  talk: 12,                                // parla e indica: chi chiede aiuto alla cassa (CL-87)
} as const
export type Action = (typeof ACTION)[keyof typeof ACTION]
export const NONE = 65_535, NO_SHELF = 0
export const TRUCK: Slot = 65_000          // il camion è uno solo
export const VEHICLES: Slot = 60_000       // da qui in su, fino al camion, i posti di automobili, moto e biciclette

/** Un tratto, scritto per esteso: che cosa fa una persona fra due istanti. */
export interface Segment {
  readonly who: Slot
  readonly action: Action
  readonly atOnce: boolean                  // «subito»: vuota la fila dei tratti e parte (negozio-3d.md, 7.6)
  readonly floor: number                    // per chi sale o scende, il piano di partenza
  readonly cart: 'ahead' | 'behind' | null  // dove sta il carrello; null se non c'è, o se per un momento non occupa nessuna casella
  readonly puts: boolean                    // chi muove della merce la posa; se no la prende
  readonly furniture: Slot                  // l'arredo che usa; NONE se nessuno
  readonly shelf: number                    // il ripiano, da 1; allo scarico, che non è un arredo, il posto del collo; NO_SHELF se nessuno
  readonly units: number                    // quanti pezzi passano di mano
  readonly fromX: number; readonly fromZ: number   // in metri
  readonly toX: number; readonly toZ: number       // l'arrivo, o il punto verso cui si gira
  readonly start: number; readonly end: number     // secondi veri dall'ora in testa al messaggio; possono essere prima
}

/** Quanti byte occupa un tratto. */
export const SEGMENT_BYTES = 32

const AT_ONCE = 128, CART_AHEAD = 16, CART_BEHIND = 32, PUTS = 64, FLOOR_BITS = 15

/** Un numero che non entra nel suo posto diventerebbe un altro numero, senza nessun errore: qui ci si ferma. */
function whole(name: string, value: number, max: number): number {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError(`tratto: ${name} vale ${value}, va da 0 a ${max}`)
  return value
}
function real(name: string, value: number): number {
  if (!Number.isFinite(value)) throw new RangeError(`tratto: ${name} vale ${value}`)
  return value
}

/** Scrive un tratto al posto `index` del blocco. In ogni numero il byte più basso viene per primo. */
export function writeSegment(block: DataView, index: number, s: Segment): void {
  const at = index * SEGMENT_BYTES
  block.setUint16(at, whole('who', s.who, 65_535), true)
  block.setUint8(at + 2, whole('action', s.action, AT_ONCE - 1) + (s.atOnce ? AT_ONCE : 0))
  block.setUint8(at + 3, whole('floor', s.floor, FLOOR_BITS) + (s.cart === 'ahead' ? CART_AHEAD : s.cart === 'behind' ? CART_BEHIND : 0) + (s.puts ? PUTS : 0))
  block.setUint16(at + 4, whole('furniture', s.furniture, 65_535), true)
  block.setUint8(at + 6, whole('shelf', s.shelf, 255))
  block.setUint8(at + 7, whole('units', s.units, 255))
  block.setFloat32(at + 8, real('fromX', s.fromX), true)
  block.setFloat32(at + 12, real('fromZ', s.fromZ), true)
  block.setFloat32(at + 16, real('toX', s.toX), true)
  block.setFloat32(at + 20, real('toZ', s.toZ), true)
  block.setFloat32(at + 24, real('start', s.start), true)
  block.setFloat32(at + 28, real('end', s.end), true)
}

/** Rilegge il tratto al posto `index` del blocco. */
export function readSegment(block: DataView, index: number): Segment {
  const at = index * SEGMENT_BYTES
  const action = block.getUint8(at + 2)
  const flags = block.getUint8(at + 3)
  return {
    who: block.getUint16(at, true),
    action: (action % AT_ONCE) as Action,
    atOnce: action >= AT_ONCE,
    floor: flags & FLOOR_BITS,
    cart: flags & CART_AHEAD ? 'ahead' : flags & CART_BEHIND ? 'behind' : null,
    puts: (flags & PUTS) !== 0,
    furniture: block.getUint16(at + 4, true),
    shelf: block.getUint8(at + 6),
    units: block.getUint8(at + 7),
    fromX: block.getFloat32(at + 8, true), fromZ: block.getFloat32(at + 12, true),
    toX: block.getFloat32(at + 16, true), toZ: block.getFloat32(at + 20, true),
    start: block.getFloat32(at + 24, true), end: block.getFloat32(at + 28, true),
  }
}

/** I tratti di un messaggio, o di uno stato completo: solo i primi `count`. */
export function readSegments(from: Pick<Frame, 'segments' | 'count'>): readonly Segment[] {
  const length = whole('count', from.count, Math.floor(from.segments.byteLength / SEGMENT_BYTES))
  const block = new DataView(from.segments)
  return Array.from({ length }, (_, index) => readSegment(block, index))
}

// ---------------------------------------------------------------- i cambiamenti

/** `at`: l'istante in cui si deve vedere. Per il resto aspettano il loro turno come i tratti. */
export type Change = { readonly at: Time } & Readonly<
  | { is: 'enter'; who: Slot; person: PersonLook }                                   // ha la faccia calma e nessuna fretta, finché non arriva un `mood`
  | { is: 'enter'; who: Slot; vehicle: VehicleLook }                                 // un'auto, una moto o una bici, con un posto da `VEHICLES` in su
  | { is: 'leave'; who: Slot }                                                       // una persona o un veicolo
  | { is: 'hands'; who: Slot; holds: Holding | null }
  | { is: 'mood'; who: Slot; face: 'happy' | 'calm' | 'upset'; hurry: boolean }     // AS-87, AS-98
  | { is: 'path'; cells: Uint16Array }                                              // la strada del proprietario (AS-88): i numeri delle caselle, per `cellFrom`
  | { is: 'furniture'; slot: Slot; now: FurnitureLook | null }                      // posato, girato, montato; null: venduto
  | { is: 'shelf'; furniture: Slot; shelf: number; product: CatalogId | null; units: number; label?: CatalogId | null; by?: Slot }
  | { is: 'dock'; crates: readonly (DockCrate | null)[]; by?: Slot }                // i sei posti dello scarico; un settimo solo quando serve (ME-113)
  | { is: 'cargo'; crates: readonly DockCrate[] }                                   // i colli a bordo del camion, nell'ordine in cui scendono (ME-35)
  | { is: 'icon'; furniture: Slot; icon: 'unserved' | 'empty' | 'build' | null; shelf?: number }   // AS-103; il ripiano, se manca la merce
  | { is: 'line'; checkout: Slot; people: number }                                  // «Cassa 1 · 3 in fila» (SC-35)
  | { is: 'balance'; now: Cents }                                                   // serve alla sagoma: verde solo se i soldi bastano (CO-54, 14)
  | { is: 'price'; product: CatalogId; price: Cents }
  | { is: 'receipt'; checkout: Slot; total: Cents }                                 // «+13,00 €», AS-102
  | { is: 'shop'; state: 'open' | 'closing' | 'closed' }
  | { is: 'name'; name: string }                                                    // il nome del negozio, su ogni insegna (PA-26)
  | { is: 'colors'; main: Tint; second: Tint }
  | { is: 'structure'; structure: StructureLook }                                   // raro: sempre intera
  | { is: 'ground'; id: Id; now: GroundLook | null }                                // una spesa lasciata a terra (CL-101), o diventata una busta che aspetta posto (CL-104); null: non c'è più
  | { is: 'sign'; model: CatalogId }                                                // quale insegna c'è adesso (SC-199)
>

export interface PersonLook {
  readonly id: Id
  readonly kind: 'owner' | 'customer' | 'employee'
  readonly look: number              // da questo numero la vista ricava viso, capelli e abiti
  readonly wardrobe: number          // l'edizione del guardaroba con cui è nato
  readonly profile?: Profile         // solo i clienti: quello con cui è nato il gruppo. Chi diventa abituale tiene i suoi vestiti (AS-84): lo dice la scheda
  readonly woman?: boolean           // solo i clienti: se chi fa la spesa è una donna. Lo dice `whoIs`, come il nome (src/shared/names.ts)
  readonly travel?: Travel           // solo i clienti: con che cosa è arrivato oggi (CL-03)
  readonly role?: CatalogId          // dalla fase 3: la divisa
  readonly companions: number        // quante persone sono con lui
}
/** Un'auto, una moto o una bici (CL-105, CL-111): un gruppo arriva sempre con la stessa (AS-69). */
export interface VehicleLook {
  readonly id: Id                    // il suo, non quello di chi ci è arrivato
  readonly model: CatalogId          // quale modello, fra quelli di `vehicles.glb`
  readonly tint: Tint
}
export interface Holding {
  readonly what: 'basket' | 'cart' | 'bag' | 'crate' | 'units'
  readonly products?: readonly CatalogId[]   // uno per pezzo, nell'ordine in cui li ha presi, al massimo 12, anche dopo aver pagato. Con `crate` uno per collo, due al massimo: il primo è quello che poserà per primo, e sta sopra (AS-89)
  readonly fill: 0 | 1 | 2 | 3
  readonly paid?: true                       // dalla fase 2, con un carrello: la spesa è nelle buste (AS-90)
  readonly bulky?: CatalogId                 // dalla fase 4: l'ingombrante sul carrello, nella sua scatola (AS-147)
}
/** Una spesa a terra: ci si clicca sopra, e ha la sua scheda. Con `bag` è già stata raccolta, oppure chi l'ha lasciata non aveva né cestino né carrello. */
export interface GroundLook { readonly id: Id; readonly cell: Cell; readonly holds: Holding }
export interface FurnitureLook extends Named {                                      // «Frigorifero a due porte 1»
  readonly place: Place
  readonly state: 'ghost' | 'parcel' | 'ready'
  readonly arrives?: Time            // solo le sagome in viaggio (CO-57)
  readonly built?: PerMille          // solo i pacchi: quanto è già montato, quando qualcuno comincia o si ferma
  readonly line?: number             // solo le casse: quanti sono in fila
  readonly shelves: readonly { readonly product: CatalogId | null; readonly units: number; readonly label?: CatalogId | null }[]   // label: il cartellino, se non è quello dei pezzi: già di un altro prodotto (ME-50), o null se è stato tolto (ME-49)
  readonly paint?: Readonly<Record<string, { readonly color: Tint; readonly finish: number }>>       // solo le parti dipinte a mano
  readonly paid?: Cents              // solo ciò che sta sul piazzale, se si è comprato: quanto è costato. Ne torna l'80% togliendolo, o coprendolo con l'edificio (CO-35)
}
export interface DockCrate { readonly product: CatalogId; readonly units: number }
export interface StructureLook {
  readonly rooms: readonly Uint16Array[]                                            // un piano l'uno, 10 320 caselle: 0 fuori, poi il numero della stanza
  readonly uses: readonly ('sales' | 'back' | 'dock')[]                             // l'uso di ogni stanza
  readonly edges: readonly { readonly edge: Edge; readonly piece: CatalogId; readonly opens: boolean; readonly back: Cents }[]   // muri, porte e vetrate: ogni pezzo una volta sola; back: quanto torna togliendolo (CO-35)
  readonly bought?: readonly { readonly back: Cents; readonly cells: readonly number[] }[]   // le caselle di edificio comprate, con il loro numero: back, quanto torna di ognuna togliendola (CO-35). Le altre c'erano già, e rendono 0
  readonly floorTints: readonly Uint8Array[]                                        // un piano l'uno: la tinta di ogni casella; 255, il colore di partenza
  readonly wallTints: readonly { readonly edge: Edge; readonly tints: readonly [Tint | null, Tint | null] }[]   // solo i bordi dipinti; prima il lato a nord o a ovest
  readonly lots: readonly number[]                                                  // i terreni comprati (CO-14): 0 la partenza; 1 e 2 i piccoli, a ovest e a est; 3 e 4 i medi; 5 e 6 i grandi; 7 l'extra grande. I numeri li tiene LOTS, in src/catalog/numbers
  readonly dock?: Place                                                             // lo scarico tutto intero: la sua casella più a nord e più a ovest, e il fronte, che guarda via dal muro del retro (CO-37). Senza, sta dov'era all'inizio
  readonly dockCells: readonly Cell[]                                               // i sei posti dei colli, nell'ordine di `dock`; il settimo, che c'è solo ogni tanto, è EXTRA_CRATE del catalogo (ME-113)
  readonly truckPath: readonly Cell[]                                               // il passaggio iniziale del camion: lì non si posa niente (CO-87). Vuoto quando si è tolto
}
