// La scheda di un cliente (SC-65), con `of` = il suo id. Nella fase 1 dice solo il suo inventario: ciò che ha preso non si vede da nessuna
// altra parte (AS-89). Dalla fase 2 c'è anche `visit`. Uscito dal lotto arriva `null`, e la scheda si chiude; dal giro 2 invece resta (SC-66).
import type { CatalogId, Cents, Id, PerMille, Time } from '../basics'
import type { PersonLook } from '../frame'
import type { GoTo } from '../notices'
import type { Goods, PageBase } from '../pages'
import type { Carrier, CauseName, Profile, Thought, Travel } from '../visitors'

export interface CustomerPage extends PageBase {
  readonly page: 'customer'
  readonly id: Id
  readonly look: number                                        // com'è vestito (AS-81): il suo ritratto è quello di chi si è cliccato
  readonly person?: PersonLook                                 // lo stesso che ha il negozio 3D: con questo il ritratto è la persona vera, con chi è venuto con lei.
  readonly goods: readonly TakenGoods[]                        // nell'ordine in cui li ha presi; restano anche dopo che ha pagato
  readonly total: Cents                                        // «Nel carrello»: quanto spende finora, la somma di `cost`
  readonly visit?: Visit                                       // tutto il resto della scheda. Manca finché le regole non lo sanno: allora si vede quella della fase 1
}
/** `cost`: tutti quei pezzi insieme, al prezzo che ha visto quando li ha presi (CL-64). */
export interface TakenGoods extends Goods { readonly cost: Cents }

/** La sua visita, com'è adesso (CL-129). */
export interface Visit {
  readonly name: string                                        // «Marco Rossi»
  readonly woman: boolean                                      // «Studentessa», «Cliente anziana»: le parole si accordano con chi si vede
  readonly profile: Profile                                    // quello con cui è nato il gruppo, mai `regular`
  readonly regular: boolean                                    // cliente abituale (CL-10)
  readonly companions: number                                  // quanti sono con lui: con 2, «Famiglia di 3»
  readonly travel: Travel                                      // con che cosa è arrivato oggi
  readonly visits: number                                      // quante ne ha fatte in tutto, compresa questa
  readonly satisfaction: PerMille | null                       // quella che avrebbe se la visita finisse adesso. null, finché non si conta: la barra non c'è
  readonly patience: PerMille | null                           // i minuti che gli restano, di quelli con cui è arrivato. null come sopra
  readonly budget: Cents                                       // «Ha con sé»: quello di oggi
  readonly carrier: Carrier                                    // come porta la spesa (CL-65)
  readonly doing: Doing
  readonly found: number; readonly wanted: number              // «Trovati 8 su 12»: gli articoli della lista, con quelli che non ci stanno e senza quello d'impulso
  readonly list: readonly ListItem[]                           // nell'ordine in cui sono nati; l'acquisto d'impulso in fondo. Come si ordinano le tessere lo decide la pagina
  readonly thoughts: readonly Thinking[]                       // gli ultimi quattro, dal più nuovo (CL-130)
}
/** Un articolo della lista. `units` è quanti pezzi ne vuole; di uno simile `product` è quello che ha preso al suo posto (CL-52). */
export interface ListItem extends Goods {
  readonly went: Went
  readonly took?: number                                       // quanti ne ha presi, solo se sono meno di `units`: «1 su 8»
  readonly cost: Cents | null                                  // quanto gli costano i pezzi che ha preso, al prezzo che ha visto; null se non ne ha
  readonly extra?: true                                        // un acquisto d'impulso, «in più» (CL-56)
}
/**
 * Com'è andata. `toTake`: da prendere. `similar`: ha preso un prodotto simile. `missing`: non c'era. `price`: costa troppo. `without`: nemmeno
 * al prezzo consigliato l'avrebbe preso, e ne fa a meno (CL-149). `noRoom`: non ci sta in mano o nel cestino, e non lo cerca (CL-68).
 * `notTaken`: non l'ha cercato, e non lo cercherà più: se ne va, o ha finito.
 */
export type Went = 'toTake' | 'taken' | 'similar' | 'missing' | 'price' | 'without' | 'noRoom' | 'notTaken'
/** Che cosa fa. */
export type Doing = Readonly<
  | { is: 'coming' }                                           // non è ancora entrato
  | { is: 'seeking'; product: CatalogId }                      // «Cerca: Latte fresco», fino a quando l'ha preso
  | { is: 'browsing' }                                         // non si vende niente che gli serve, e guarda qualche ripiano (CL-147)
  | { is: 'toCheckout'; full: boolean }                        // «Va alla cassa». `full`: ha ancora della lista, ma non ci sta altro. Se no «Ha finito la spesa.»
  | { is: 'inLine'; minutes: number }                          // da quanti minuti interi è in fila
  | { is: 'paying' }
  | { is: 'leaving'; why: Why | null }                         // esce. null: ha pagato. Chi non compra dice subito perché (CL-97)
  | { is: 'left'; at: Time; why: Why | null }                  // è uscito, a quell'ora (SC-66)
>
/** La causa (CL-98), il prodotto di cui parla, se c'è, e il suo «Portami lì». */
export interface Why { readonly cause: CauseName; readonly product?: CatalogId; readonly goTo: GoTo }
/** Un pensiero, e dove porta un clic: con `goTo` vuoto la freccia non c'è. */
export interface Thinking { readonly at: Time; readonly thought: Thought; readonly goTo: GoTo }
