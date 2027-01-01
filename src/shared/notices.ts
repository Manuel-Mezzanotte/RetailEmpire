// Gli avvisi (docs/tecnica/formati.md, 7). Fase 1.
import type { CatalogId, Cell, Cents, Id, Named, Time } from './basics'
import type { PageRequest } from './pages'

/**
 * Come si rimedia: il primo che vale. `coming`: la merce la sta già portando il proprietario; dalla fase 3, se la porta un altro, `who` è
 * il suo nome. `aboard`: è arrivata, ma aspetta sul camion che si liberi un posto (ME-35).
 */
export type Remedy =
  | { readonly then: 'coming'; readonly who?: string }
  | { readonly then: 'restock' }
  | { readonly then: 'aboard' }
  | { readonly then: 'arrives'; readonly at: Time }
  | { readonly then: 'order' }

/** Che cosa ferma una cassa senza buste: chi aspetta lì, o l'apertura del negozio (PA-127). C'è solo se l'avviso è urgente. */
export type Stops = { readonly stops?: 'opening' } | { readonly stops: 'customers'; readonly waiting: number }
/**
 * Di buste ce n'è ancora in un'altra cassa, e un ordine adesso sarebbe rifiutato: `makeRoom` perché non c'è posto, `tooPoor` perché per un
 * collo mancano `missing` centesimi. Quando non ce n'è più da nessuna parte `order` passa sempre (ME-113).
 */
export type NoOrder = { readonly then: 'makeRoom' } | { readonly then: 'tooPoor'; readonly missing: Cents }
/** Prima di ordinare delle buste si può servire a una cassa che ne ha ancora, `other`: chi aspettava ci va da solo, e non è fermo niente (CL-160). */
export type BagsRemedy = ((Remedy | NoOrder) & Stops) | { readonly then: 'serve'; readonly other: Named }

/** Ogni codice con i suoi dati: ciò che c'è in `data` di quell'avviso. */
export interface NoticeData {
  readonly 'checkout.unserved': { readonly furniture: Named; readonly waiting: number }
  /** `units`: le buste che restano in quella cassa (ME-112). */
  readonly 'checkout.bags': { readonly furniture: Named; readonly units: number } & BagsRemedy
  readonly 'shop.nothingToSell': Readonly<Record<never, never>>
  readonly 'product.missing': Remedy
  readonly 'stockroom.full': { readonly crates: number }
  readonly 'truck.holding': { readonly crates: number }
  readonly 'parcel.arrived': { readonly furniture: Named }
  /** `product`: c'è da scegliere un prodotto; `serve`: è una cassa; `store`: è uno scaffale del retro. Dalla fase 2, per gli altri arredi, manca. */
  readonly 'furniture.ready': { readonly furniture: Named; readonly then?: 'product' | 'serve' | 'store' }
  /** L'ultima consegna: quanti colli sono arrivati, quanti sono entrati in magazzino e quanti sono rimasti allo scarico. */
  readonly 'delivery.arrived': { readonly crates: number; readonly stockroom: number; readonly dock: number }
  /** `money`: i soldi di quel giorno, cioè di quanto è cambiato il saldo (SO-34, decisione 95). */
  readonly 'day.closed': { readonly day: number; readonly money: Cents }
  /** Chi è venuto e non ha trovato niente di ciò che cercava (CL-145): quanti clienti, e il prodotto che hanno cercato di più. */
  readonly 'customers.foundNothing': { readonly customers: number; readonly product: CatalogId }
  // questi tre li aggiunge la pagina, non le regole, e non finiscono nel salvataggio
  readonly 'save.failing': Readonly<Record<never, never>>                           // PA-104
  readonly 'game.slow': Readonly<Record<never, never>>                              // SC-154
  readonly 'game.updated': Readonly<Record<never, never>>                           // SC-128, con «Ricarica»
}
export type NoticeCode = keyof NoticeData
export type NoticeLevel = 'urgent' | 'warning' | 'info'   // !!, !, i

/** Dove porta un clic su un avviso, o «Portami lì»: la scheda di un arredo, una casella, una pagina del tablet (SC-127, SC-128). */
export interface GoTo { readonly furniture?: Id; readonly cell?: Cell; readonly page?: PageRequest; readonly action?: 'reload' }

export interface Notice {
  readonly id: Id
  readonly code: NoticeCode                       // uno di quelli qui sopra: 'product.missing'
  readonly level: NoticeLevel
  readonly about: Id | CatalogId | null           // la cosa: codice + cosa = un avviso solo (SC-125)
  readonly data: Readonly<Record<string, number | string | Named>>
  readonly since: Time; readonly until: Time | null   // null: il problema c'è ancora
  readonly read: boolean
  readonly goTo: GoTo
}
