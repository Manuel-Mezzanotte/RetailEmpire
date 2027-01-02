// Fra la pagina e il negozio 3D (docs/tecnica/formati.md, 11). La mappa piatta ha la stessa porta.
import type { CatalogId, Cell, Cents, Edge, Id, PerMille, Place, Portion, Time, Tint } from './basics'
import type { IndoorUse, PaintSpot } from './commands'
import type { PageState } from './envelopes'
import type { Frame, FurnitureLook, Holding, PersonLook } from './frame'
import type { Reason, Reply } from './reasons'
import type { Snapshot } from './snapshot'
import type { Ears, SoundName, Spot } from './sounds'

export interface World {
  // la partita
  open(all: Snapshot, camera: PageState['camera'] | null): Promise<void>   // SC-25. Con null la vista resta dov'è: dopo un salto, o dopo un `resync`
  frame(f: Frame): void
  time(): Time                                                             // l'istante che si vede adesso: scorre a ogni fotogramma, e in pausa sta fermo (SC-79)
  close(): void
  // come si guarda
  settings(s: { readonly quality: 'high' | 'medium' | 'low'; readonly language: 'it' | 'en'; readonly calm: boolean }): void     // calm: meno movimento (AS-107)
  view(v: { readonly floor: number; readonly walls: 'low' | 'high'; readonly from: 'inside' | 'outside'; readonly grid: boolean }): void  // SC-34, tasto G
  steer(s: { readonly right: number; readonly ahead: number; readonly turn: number; readonly closer: number }): void                      // i tasti tenuti premuti: da −1 a 1
  covered(by: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number }): void   // quanto coprono barre e scheda, in punti: ogni volta che cambia
  flyTo(where: Thing | 'all' | 'owner'): void                              // SC-127, il mirino di SC-36, tasti 0 e P
  // che cosa c'è in mano, che cosa è scelto
  hold(what: Held | null): void
  turn(): void                                                             // tasto R
  select(thing: Thing | null): void                                        // il contorno spesso (AS-101)
  preview(what: Preview | null): void
  answer(reply: Reply): void                                               // che cosa hanno risposto le regole a una posa, ad «Applica», a «Demolisci»
  picture(): Promise<Uint8Array<ArrayBuffer> | null>                       // l'immagine dello slot (PA-87); null se non riesce
}

/** Ciò che serve di un `AbortSignal`: è della pagina, e nei formati comuni la pagina non c'è. */
export interface TakenBack { readonly aborted: boolean; addEventListener(type: 'abort', listener: () => void, how: { readonly once: true }): void }
/** Le miniature. Va anche senza una partita aperta: serve a «Nuova partita» (SC-22) e ai riquadri del tablet (SC-74, SC-77). */
export interface Studio {
  // un indirizzo per <img>. large: l'immagine grande della pagina di un arredo. ahead: si prepara prima che serva, e passa dopo ciò che qualcuno guarda.
  // signal: chi l'ha chiesta può ritirarla; se non è ancora cominciata lascia il posto, e non arriva nessuna risposta
  draw(what: Portrait, how: { readonly language: 'it' | 'en'; readonly main: Tint; readonly second: Tint; readonly large?: true; readonly ahead?: true; readonly signal?: TakenBack }): Promise<string>
  close(): void
}
export type Portrait = Readonly<{ model: CatalogId } | { crate: CatalogId } | { front: string; symbol: number; avatar: 0 | 1 } | { person: PersonLook; member: number }>   // un arredo, un prodotto, un pezzo di muro; il collo chiuso di un prodotto, con la sua etichetta; l'insegna di SC-22 con il suo nome; o una persona dalla vita in su. member: il suo posto nel gruppo, 0 è chi fa la spesa

export type Held = Readonly<
  | { model: CatalogId; moving?: Id; replacing?: Id }                      // da comprare; con `moving`, da spostare; con `replacing`, al posto di quell'arredo, che intanto si nasconde (SC-49)
  | { piece: CatalogId; moving?: Edge; becomes?: IndoorUse | null }        // un pezzo di muro (CO-128, CO-33); becomes: solo spostandolo, come per `demolish`
  | { brush: 'floor' | 'walls'; whole: boolean }                           // «Dipingi»; whole: tutta la stanza (CO-115)
  | { dropper: true }                                                      // il contagocce (CO-116)
  | { portion: Portion; room: number | IndoorUse | null }                  // «Ingrandisci» (SC-195): la stanza che cresce; null: quella che la porzione tocca; 'sales' e 'back': una stanza nuova
  | { demolish: 'piece' | Portion; becomes: IndoorUse | null }             // «Demolisci» da Costruisci (SC-216); becomes: che cosa diventano una sala e un retro che si uniscono (CO-27); null finché non si è scelto
  | { dock: true }                                                         // lo scarico, tutto intero, da spostare (CO-37): `at` è il suo posto, e il fronte guarda via dal muro del retro
  | { project: readonly YardPiece[] }                                      // un progetto del piazzale, o un disegno del giocatore: si gira come un arredo (SC-48)
>
/** Un pezzo di un progetto. `at` si conta dall'angolo a nord ovest del disegno, che è la casella (1, 1), prima di girarlo. */
export interface YardPiece { readonly model: CatalogId; readonly at: Place }
export type Preview = Readonly<
  | { spots: readonly PaintSpot[]; tint: Tint | null }                     // prima di «Applica» (CO-119)
  | { remove: Edge }                                                       // prima di «Demolisci»: il pezzo diventa rosso (SC-45)
  | { rooms: true }                                                        // «Stanze»: ogni stanza con la sua tinta, il nome e quante caselle sono (SC-46)
  | { lots: readonly { readonly lot: number; readonly open: boolean }[] }  // «Terreni»: quelli da mostrare, visti dall'alto; open: si può già comprare, se no ha il lucchetto (SC-47)
  | { sign: CatalogId }                                                    // un'altra grandezza dell'insegna, sulla facciata (SC-199)
>

/** Una cosa del negozio, sempre con il suo id. I «posti» della sezione 4 restano fra le regole e il mondo. */
export type Thing = Readonly<
  | { furniture: Id; shelf?: number } | { person: Id } | { owner: true }
  | { wall: Edge; side: 0 | 1 } | { cell: Cell } | { dock: true } | { truck: true } | { sign: true }
  | { ground: Id }                                                         // una spesa a terra (CL-101)
  | { car: Id }                                                            // un'auto, una moto o una bici: la scheda apre anche la visita di chi ci è arrivato (SC-59)
  | { room: number }                                                       // il suo numero in `rooms`, da 1: si sceglie solo mentre si vedono le stanze
  | { lot: number }                                                        // il suo numero in LOTS: si sceglie solo mentre si vedono i terreni
  | { truckWay: true }                                                     // il passaggio iniziale del camion: si indica solo con «Demolisci» in mano (CO-87)
>

export type WorldEvent =
  // si carica, si rompe
  | Readonly<
      | { is: 'loading'; doing: 'download' | 'prepare'; done: PerMille }   // la barra di SC-25
      | { is: 'missing'; model: CatalogId }                                // un modello che non c'è: al suo posto sta una scatola grigia
      | { is: 'lost' } | { is: 'back' }                                    // la scheda grafica si è fermata, è tornata (TECNICA.md, 8)
      | { is: 'slow'; fps: number }                                        // SC-154
      | { is: 'broken'; message: string }                                  // SC-26
      // per le altre parti
      | { is: 'camera'; camera: PageState['camera'] }                      // ogni volta che la vista si ferma: va nel salvataggio
      | { is: 'sound'; name: SoundName; at: Spot | null; from: number }    // AS-111: dove nasce, se in un punto; da che secondo del suono si comincia
      | { is: 'ears'; ears: Ears }                                         // da dove si guarda, e quanta gente c'è lì (AS-111, AS-112): cinque volte al secondo
      | { is: 'spare'; segments: ArrayBuffer } | { is: 'resync' }          // da girare alle regole (sezione 9)
    >
  // il mouse: x e y sono punti dello schermo, dove la pagina scrive la riga, il prezzo o il motivo (SC-35, SC-39, SC-41)
  | ({ readonly x: number; readonly y: number } & Readonly<
      | { is: 'over'; thing: Thing | null; about: FurnitureLook | Readonly<{ piece: CatalogId }> | Readonly<{ crates: number }> | Readonly<{ aboard: number }> | Readonly<{ left: Holding }> | null }   // crates: allo scarico; aboard: ancora sul camion; left: a terra
      | { is: 'pick'; thing: Thing }                                       // un clic
      | { is: 'walkTo'; cell: Cell }                                       // un clic destro breve (SC-38): la casella indicata, anche se è occupata
      | { is: 'held'; what: Held; at: Place | Edge | null; why: Reason | null   // la sagoma ha cambiato casella o verso
          replaces?: Readonly<{ pieces: readonly CatalogId[]; back: Cents }>   // ciò che sparisce, prima quello che vale di più, e quanto torna: sotto un pezzo di muro, sotto una porzione nuova, o ciò che si demolisce
          after?: Cents                                                    // solo un pezzo di muro e una porzione: il saldo dopo, con ciò che torna, se i soldi bastano
          cost?: Cents                                                     // solo una porzione e un progetto: si pagano solo le caselle, o i pezzi, che non ci sono ancora (CO-23, CO-92)
          room?: number                                                    // solo una porzione: la stanza che crescerebbe qui
          joins?: true                                                     // demolendo o spostando un pezzo: una sala e un retro diventano una stanza sola, e prima si sceglie quale (CO-27)
          thing?: Thing                                                    // solo con `demolish: 'piece'`, se sotto non c'è un muro: il passaggio del camion, o un pezzo del piazzale
          lacks?: Reason                                                   // si può mettere lo stesso, ma a un posto auto o a un progetto manca la strada (CO-129, SC-213)
          cared?: Readonly<{ before: PerMille; after: PerMille }> }        // solo una decorazione o una luce: quanta sala è curata adesso, e quanta con lei qui (CL-162)
      | { is: 'place'; what: Held; at: Place | Edge; again: boolean }      // un clic su una sagoma verde; again: con Maiusc (CO-42)
      | { is: 'brush'; spots: readonly PaintSpot[] } | { is: 'tint'; tint: Tint }
    >)
