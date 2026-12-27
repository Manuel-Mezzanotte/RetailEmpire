// Un prezzo cambiato a mano: scritto nella casella, o con «−» e «+» (SC-82, SC-188).
import type { Cents } from '@/shared/basics'

/**
 * Quanti centesimi vuole dire: «1,60», «1.60», «1,6 €», «2». La virgola e il punto valgono uguale nelle due lingue: chi nel gioco in italiano
 * scrive 1.60 vuole un euro e sessanta. `null` se non è un importo, o se ha più di due decimali: allora resta il prezzo di prima.
 */
export function centsOf(written: string): Cents | null {
  const [, euros, decimals = ''] = /^(\d{0,6})(?:[.,](\d{0,2}))?$/.exec(written.replace(/[\s€]/g, '')) ?? []
  return euros || decimals ? Number(euros) * 100 + Number(decimals.padEnd(2, '0')) : null
}

/** Di quanto si cambia un prezzo in un colpo: 5 centesimi sotto 1 €, 10 fino a 20 €, 1 € oltre. */
const stepAt = (price: Cents): Cents => (price < 100 ? 5 : price < 2_000 ? 10 : 100)
export const more = (price: Cents): Cents => price + stepAt(price)
/** Il passo è quello che ha portato fin lì: dopo un «+», «−» rimette il prezzo di prima. Sotto un centesimo non si va (SO-04). */
export const less = (price: Cents): Cents => Math.max(1, price - stepAt(price - 1))
