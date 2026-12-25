// Le percentuali (docs/tecnica/regole.md, 5).
import { WHOLE } from '../../catalog'
import type { Cents, PerMille } from '../../shared/basics'

/**
 * Una parte di un importo, al centesimo più vicino; mezzo centesimo diventa uno (SO-01). Si arrotonda una volta sola, alla fine.
 * L'importo non è mai sotto zero: il segno lo mette chi paga o chi incassa. *Perché:* mezzo centesimo «in su» di un numero negativo
 * andrebbe dalla parte sbagliata.
 */
export function share(amount: Cents, perMille: PerMille): Cents {
  if (amount < 0) throw new RangeError(`percentuali: l'importo ${amount} è sotto zero`)
  return Math.floor((amount * perMille * 2 + WHOLE) / (WHOLE * 2))
}
