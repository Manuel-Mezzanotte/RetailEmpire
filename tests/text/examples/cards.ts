// I dati con cui si provano le frasi di src/text/it/cards.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { cards as texts } from '@/text'
import type { Examples } from '../check'

const shelf = { id: 71, model: 'wall-shelf-small', number: 2 }
/** Le 20:00 del giorno 34, un sabato, e la mezzanotte con cui finisce. */
const EIGHT_PM = 33 * 1_440_000 + 20 * 60_000, MIDNIGHT = 34 * 1_440_000

export const cards: Examples<typeof texts.it> = {
  thing: {
    words: {
      shelf: [{ shelf: 3 }],
      module: [{ shelf: 2 }],
      paid: [{ paid: 125_000 }],
    },
  },
  says: {
    words: {
      'parcel.onTheWay': [{ left: 120_000 }, { left: 60_000 }],
      'parcel.toBuild': [{ left: 15_000 }, { left: 1_000 }],
      'product.missing': [{ product: 'butter' }],
      'owner.build': [{ furniture: shelf }],
      'owner.restock': [{ product: 'butter' }],
      'owner.takeBack': [{ product: 'butter' }],
      'owner.putBack': [{ product: 'butter' }],
      'owner.store': [{ product: 'butter' }],
      'dock.holding': [{ crates: 1 }, { crates: 2 }],
      'dock.crates': [{ crates: 1 }, { crates: 5 }],
      'truck.brings': [{ crates: 1 }, { crates: 3 }],
      'truck.holding': [{ crates: 1 }, { crates: 2 }],
      'shop.openUntil': [{ at: EIGHT_PM, today: true }, { at: EIGHT_PM, today: false }, { at: MIDNIGHT, today: true }, { at: MIDNIGHT, today: false }],
      'shop.closedUntil': [{ closing: false, at: EIGHT_PM, today: true }, { closing: false, at: MIDNIGHT, today: false }, { closing: true, at: EIGHT_PM, today: false }],
      'shop.closedAlways': [{ closing: false }, { closing: true }],
      'shop.cannotOpen': [{ closing: false, why: { code: 'open.noCheckout' } }, { closing: true, why: { code: 'open.noBags', then: 'restock' } }],
    },
  },
}
