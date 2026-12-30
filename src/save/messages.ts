// Le buste fra la pagina e il processo dei salvataggi. Le conosce solo questa cartella: la pagina parla con ./client.ts.
import type { SlotNumber, StoredSave, Uuid } from '../shared/saves'
import type { SlotSummary } from '../shared/slots'
import type { Bytes } from './rows'

/** Una copia come si legge su uno slot (PA-87). `savedAt`: null se aspetta ancora in questo browser, cioè «Da sincronizzare» (SC-24). */
export type ShownCopy = Omit<StoredSave, 'savedAt'> & { readonly savedAt: string | null }
export interface SlotsView {
  /** Gli slot 1, 2 e 3; null se è vuoto. Una copia che aspetta in questo browser sta davanti a quella del sito (PA-120). */
  readonly slots: readonly [ShownCopy | null, ShownCopy | null, ShownCopy | null]
  /** Lo slot che apre «Continua» (PA-15); null se non c'è niente da riaprire. */
  readonly last: SlotNumber | null
  /** Se il sito li ha detti almeno una volta: prima, di uno slot senza niente non si sa se è vuoto. */
  readonly known: boolean
  /** Che cosa ha il sito in ogni slot, anche dove davanti c'è una copia di questo browser. */
  readonly onSite: readonly [StoredSave | null, StoredSave | null, StoredSave | null]
  /** Tutte le copie che aspettano in questo browser, dalla più vecchia, anche quelle di un'altra scheda aperta: eliminando si mostrano tutte (PA-98). */
  readonly here: readonly HereCopy[]
  /** Le copie che il sito non ha ancora, dalla più vecchia: partono in quest'ordine (PA-120). Quelle di una scheda ancora aperta le manda lei. */
  readonly waiting: readonly ShownCopy[]
  /** Le copie che non possono partire da sole: sul sito c'è altro, e sceglie il giocatore (PA-108, PA-121). */
  readonly asking: readonly Asking[]
}
/** Una copia che aspetta in questo browser. */
export interface HereCopy {
  readonly slot: SlotNumber
  readonly copy: ShownCopy
  /** Quando è nata, secondo questo computer: il sito una data non gliel'ha ancora data. */
  readonly madeAt: string
}
/** Una copia di questo browser, e ciò che il sito ha nel suo slot: un'altra, o niente se lì la partita è stata eliminata. */
export interface Asking extends HereCopy {
  readonly there: StoredSave | null
  /** Quale copia si perde conservandola in uno dei due slot manuali (PA-109). */
  readonly lost: { readonly 2: ShownCopy | null; readonly 3: ShownCopy | null }
}
/** Che cosa si fa di quella copia. `back`: «Rimettila lì», solo se lo slot è vuoto; `drop`: si toglie da questo browser. */
export type Choice = 'back' | 'drop' | { readonly keepIn: { readonly slot: 2 | 3; readonly saw: Uuid | null } }

/** A che punto sono le copie di questa partita. */
export interface SavesState {
  /** Le tre parole di PA-103: «In attesa», «Da sincronizzare», «Salvato». */
  readonly word: 'waiting' | 'unsynced' | 'saved'
  /** Quando il sito ha confermato l'ultima, con la sua data; null se ancora nessuna. */
  readonly savedAt: string | null
  /** «La partita non si salva»: va tenuta aperta la pagina (PA-104). */
  readonly failing: boolean
  /** La partita è passata a un'altra finestra: qui si ferma, e sceglie il giocatore (PA-107). Dal menu: una copia non parte, perché altrove si sta giocando. */
  readonly elsewhere: boolean
  /** `over`: l'accesso è finito (PA-122); `another`: in questo browser è entrato un altro account (PA-125). Appena rientra quello giusto torna `in`. */
  readonly access: 'in' | 'over' | 'another'
  /** La versione del gioco che c'è sul sito (SC-128); null finché non l'ha detta: lo dice a chi gioca. */
  readonly build: string | null
}

/** Che cosa si fa della partita dello slot 1, per far posto a un'altra: la risposta alla domanda di PA-29 e PA-97. */
export interface Room {
  /** La copia che la domanda ha mostrato. */
  readonly saw: Uuid
  /** Dove si conserva, e quale copia si perde lì (PA-109); null se la si sostituisce. */
  readonly keepIn: { readonly slot: 2 | 3; readonly saw: Uuid | null } | null
}
export type Opening = Readonly<
  /** Si può giocare: `play` è il numero di questa partita aperta; `saved` il testo da dare alle regole, e `save` il codice della copia, null per una nuova. */
  | { is: 'ready'; play: number; saved: Bytes | null; save: Uuid | null }
  /** Si sta giocando in un'altra finestra (PA-106): `savedAt` è l'ultimo salvataggio nello slot 1. «Continua qui» richiede la stessa cosa con `take`. */
  | { is: 'elsewhere'; savedAt: string | null }
  /** Intanto qualcosa è cambiato, e non si è fatto niente: quella copia lì non c'è più, oppure la domanda va rifatta. */
  | { is: 'changed'; view: SlotsView }
  /** La copia è rovinata: si conserva com'è (PA-119). */
  | { is: 'broken' }
  /** «Non riesco a conservare la partita» (PA-118): non è cambiato niente. */
  | { is: 'notKept' }
>

/** Una copia appena fatta dalle regole, con il suo testo mai compresso. */
export interface FreshCopy {
  readonly bytes: Bytes
  readonly summary: SlotSummary
  readonly picture: Bytes | null
}
/** «Salva qui» (PA-90…93). */
export interface ByHand {
  readonly slot: SlotNumber
  /** Il nome scritto dal giocatore; null se non l'ha scritto. */
  readonly name: string | null
  /** La copia che la conferma ha mostrato; null se lo slot era vuoto. */
  readonly saw: Uuid | null
  /** «Conserva questa copia» di una partita passata a un'altra finestra (PA-107): qui finisce, e la sua ultima copia per lo slot 1 lascia questo browser. */
  readonly moves?: true
}
/** `changed`: nello slot non c'è più la copia mostrata, e la conferma si rifà. `left`: quella partita non è più aperta. */
export type Kept = 'kept' | 'changed' | 'left'

export type Chosen = 'done' | 'changed'

/** Che cosa si è visto prima di eliminare uno slot (PA-98): la copia del sito, e quelle che aspettano in questo browser. */
export interface Erasing {
  readonly slot: SlotNumber
  readonly saw: Uuid | null
  readonly copies: readonly Uuid[]
}

/** Ciò che la pagina chiede, e che cosa riceve. */
export interface Questions {
  look: { ask: object; reply: SlotsView }
  picture: { ask: { readonly slot: SlotNumber; readonly save: Uuid }; reply: Bytes | null }
  begin: { ask: { readonly game: Uuid; readonly room: Room | null; readonly take: boolean }; reply: Opening }
  open: { ask: { readonly slot: SlotNumber; readonly save: Uuid; readonly room: Room | null; readonly take: boolean }; reply: Opening }
  /** «Riprendila qui» (PA-107). */
  resume: { ask: { readonly play: number }; reply: Opening }
  copy: { ask: { readonly play: number; readonly copy: FreshCopy; readonly byHand: ByHand | null }; reply: Kept }
  /** Una copia per lo slot 1 che arriva dritta dal processo delle regole, da `from` (docs/tecnica/salvataggi.md, 5). */
  copyFrom: { ask: { readonly play: number; readonly from: MessagePort; readonly picture: Bytes | null }; reply: Kept }
  /** Ciò che aspetta parte adesso: «Esci» e «Riprova» (PA-99, PA-100). Risponde se è arrivato tutto, appena lo sa. */
  send: { ask: object; reply: boolean }
  /** `saw`: la copia del sito che la domanda ha mostrato. */
  choose: { ask: { readonly save: Uuid; readonly saw: Uuid | null; readonly choice: Choice }; reply: Chosen }
  erase: { ask: Erasing; reply: Chosen }
  /** L'account non esiste più (PA-12): di lui in questo browser non resta niente. */
  wipe: { ask: object; reply: 'done' }
}
export type Question = { [Kind in keyof Questions]: { readonly kind: Kind; readonly n: number } & Questions[Kind]['ask'] }[keyof Questions]
export type ToSaves =
  | { readonly kind: 'start'; readonly player: string; readonly window: Uuid }
  | Question
  | { readonly kind: 'forget'; readonly n: number }      // nessuno aspetta più quella risposta
  | { readonly kind: 'leave'; readonly play: number }    // quella partita non è più aperta
  | { readonly kind: 'online' }                          // è tornata la rete, o è rientrato l'account: ciò che aspetta parte subito, e il segnale anche
export type FromSaves =
  | { readonly kind: 'reply'; readonly n: number; readonly reply: Questions[keyof Questions]['reply'] }
  | { readonly kind: 'failed'; readonly n: number; readonly message: string }
  | { readonly kind: 'slots'; readonly view: SlotsView }
  | { readonly kind: 'state'; readonly state: SavesState }
