// I dati con cui si provano le frasi di src/text/it/cards.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { cards as texts } from '@/text'
import type { Examples } from '../check'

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
    },
  },
}
