// I dati con cui si provano le frasi di src/text/it/cards.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { cards as texts } from '@/text'
import type { Examples } from '../check'

const shelf = { id: 71, model: 'wall-shelf-small', number: 2 }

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
    },
  },
}
