// Quanto accetta di pagare un cliente (SO-06…10; docs/tecnica/regole.md, 5).
import { ACCEPTANCE, DIFFICULTIES, WHOLE, getProduct } from '../../catalog'
import type { CatalogId, Cents, PerMille } from '../../shared/basics'
import { STREAM, pick, textId } from '../../shared/dice'
import { exp } from '../numbers/exp'
import { share } from '../numbers/share'
import type { State } from '../state'

/** Di chi è la sorte: il gruppo, e il giorno della visita. Nella fase 1 fa le veci del gruppo il numero del cliente, che ogni giorno riparte da 0. */
export interface Visit { readonly group: number; readonly day: number }

/**
 * Come guarda un prezzo: di quanto si sposta la metà che accetta, secondo quanto gli importa e chi è (SO-08, SO-09). `like`: l'articolo che
 * cercava, se di questo prodotto gli importa solo perché gli somiglia (CL-52).
 */
export interface Taste { readonly shift: PerMille; readonly like: CatalogId }

/**
 * Fino a quanto pagherebbe un pezzo di quel prodotto (SO-06). È già deciso: chiederlo un'altra volta dà la stessa cifra (CL-14). Senza un gusto
 * vale la riga «Normale», per tutti e a qualunque difficoltà: era così nella fase 1 (SO-07).
 */
export function mostFor({ seed, shop: { difficulty } }: State, { group, day }: Visit, product: CatalogId, taste: Taste | null = null): Cents {
  const reach = reachWith(taste?.shift ?? 0)[pick(WHOLE, seed, STREAM.maxPrice, group, day, textId(taste?.like ?? product))]
  const most = Math.floor((getProduct(product).price * reach) / WHOLE)
  // la difficoltà moltiplica tutto, non solo la parte sopra il consigliato (SO-10)
  return taste ? share(most, DIFFICULTIES[difficulty].prices) : most
}
/** Se a quel prezzo lo prende (CL-51). Chiesto con il consigliato dice se l'avrebbe preso comunque, o se ne fa a meno (CL-149). */
export const accepts = (state: State, visit: Visit, product: CatalogId, price: Cents, taste: Taste | null = null): boolean => price <= mostFor(state, visit, product, taste)

/** Le file già preparate, una per ogni spostamento: sono una ventina, e sempre le stesse. */
const LINES = new Map<PerMille, readonly PerMille[]>()
function reachWith(shift: PerMille): readonly PerMille[] {
  let line = LINES.get(shift)
  if (!line) LINES.set(shift, line = lineUp(shift))
  return line
}
/** Mille clienti in fila, dal meno generoso: fino a quanti millesimi del consigliato arriva ognuno. */
export const REACH: readonly PerMille[] = reachWith(0)

function lineUp(shift: PerMille): PerMille[] {
  const reach: PerMille[] = []
  for (let part = 1; reach.length < WHOLE; part++) {
    // chi a un millesimo in più non ci sta arriva fin qui
    const further = howMany(part + 1 - shift)
    while (WHOLE - reach.length > further) reach.push(part)
  }
  return reach
}
/** Quanti clienti su mille prendono un pezzo che costa `part` millesimi del consigliato (SO-08). */
function howMany(part: PerMille): number {
  return Math.round(WHOLE / (1 + exp((ACCEPTANCE.steep * (part - ACCEPTANCE.half)) / WHOLE)))
}
