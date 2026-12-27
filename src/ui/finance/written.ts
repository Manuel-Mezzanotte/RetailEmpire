// Un prezzo scritto a mano (SC-82).
import type { Cents } from '@/shared/basics'

/**
 * Quanti centesimi vuole dire: «1,60», «1.60», «1,6 €», «2». La virgola e il punto valgono uguale nelle due lingue: chi nel gioco in italiano
 * scrive 1.60 vuole un euro e sessanta. `null` se non è un importo, o se ha più di due decimali: allora resta il prezzo di prima.
 */
export function centsOf(written: string): Cents | null {
  const [, euros, decimals = ''] = /^(\d{0,6})(?:[.,](\d{0,2}))?$/.exec(written.replace(/[\s€]/g, '')) ?? []
  return euros || decimals ? Number(euros) * 100 + Number(decimals.padEnd(2, '0')) : null
}
