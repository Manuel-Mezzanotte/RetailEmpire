// Quanto accetta di pagare un cliente (SO-06…08; docs/tecnica/regole.md, 5).
import { ACCEPTANCE, WHOLE, getProduct } from '../../catalog'
import type { CatalogId, Cents, PerMille } from '../../shared/basics'
import { STREAM, pick, textId } from '../../shared/dice'
import { exp } from '../numbers/exp'
import type { State } from '../state'

/** Di chi è la sorte: il gruppo, e il giorno della visita. Nella fase 1 fa le veci del gruppo il numero del cliente, che ogni giorno riparte da 0. */
export interface Visit { readonly group: number; readonly day: number }

/** Fino a quanto pagherebbe un pezzo di quel prodotto (SO-06). È già deciso: chiederlo un'altra volta dà la stessa cifra (CL-14). */
export function mostFor({ seed }: State, { group, day }: Visit, product: CatalogId): Cents {
  const reach = REACH[pick(WHOLE, seed, STREAM.maxPrice, group, day, textId(product))]
  return Math.floor((getProduct(product).price * reach) / WHOLE)
}
/** Se a quel prezzo lo prende (CL-51). Chiesto con il consigliato dice se l'avrebbe preso comunque, o se ne fa a meno (CL-149). */
export const accepts = (state: State, visit: Visit, product: CatalogId, price: Cents): boolean => price <= mostFor(state, visit, product)

/** Mille clienti in fila, dal meno generoso: fino a quanti millesimi del consigliato arriva ognuno. Si prepara una volta sola, all'avvio. */
export const REACH: readonly PerMille[] = lineUp()

function lineUp(): PerMille[] {
  const reach: PerMille[] = []
  for (let part = 1; reach.length < WHOLE; part++) {
    // chi a un millesimo in più non ci sta arriva fin qui
    const further = howMany(part + 1)
    while (WHOLE - reach.length > further) reach.push(part)
  }
  return reach
}
/** Quanti clienti su mille prendono un pezzo che costa `part` millesimi del consigliato (SO-08). */
function howMany(part: PerMille): number {
  return Math.round(WHOLE / (1 + exp((ACCEPTANCE.steep * (part - ACCEPTANCE.half)) / WHOLE)))
}
