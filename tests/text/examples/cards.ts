// I dati con cui si provano le frasi di src/text/it/cards.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { cards as texts } from '@/text'
import type { Examples } from '../check'

const shelf = { id: 71, model: 'wall-shelf-small', number: 2 }

export const cards: Examples<typeof texts.it> = {
  thing: {
    words: {
      paid: [{ paid: 125_000 }],
    },
  },
  shelves: {
    words: {
      door: [{ door: 2 }],
      then: [{ product: 'yogurt' }],
      place: [
        { isModule: false, row: 3, side: 'right', door: null }, { isModule: false, row: 3, side: null, door: null }, { isModule: false, row: 3, side: null, door: 2 },
        { isModule: false, row: null, side: 'back', door: null }, { isModule: true, row: 2, side: null, door: null }, { isModule: true, row: null, side: 'left', door: null },
      ],
      chosen: [
        { product: 'butter', isModule: false, row: 3, side: 'right', door: null }, { product: 'butter', isModule: false, row: 3, side: null, door: null },
        { product: 'butter', isModule: false, row: 3, side: null, door: 2 }, { product: 'spaghetti', isModule: false, row: null, side: 'back', door: null },
        { product: 'spaghetti', isModule: true, row: 2, side: null, door: null }, { product: 'fresh-milk', isModule: true, row: null, side: 'left', door: null },
        { product: null, isModule: false, row: 1, side: 'left', door: null }, { product: null, isModule: true, row: 1, side: null, door: null },
        { product: 'rice', isModule: false, row: null, side: null, door: null },
      ],
    },
  },
  assign: {
    words: {
      waiting: [{ units: 1, arriving: 0 }, { units: 60, arriving: 0 }, { units: 60, arriving: 24 }, { units: 60, arriving: 1 }, { units: 0, arriving: 24 }],
    },
  },
  sale: {
    buttons: { sellFor: [{ value: 4_500 }, { value: 1_037_550 }] },
    words: {
      share: [{ percent: 30, value: 4_500 }, { percent: 50, value: 25_000 }],
      toStockroom: [{ units: 1 }, { units: 27 }],
      toDock: [{ units: 1 }, { units: 20 }],
    },
  },
  truck: {
    words: {
      crates: [{ crates: 1 }, { crates: 3 }],
      aboard: [{ units: 1 }, { units: 24 }],
    },
  },
  goods: {
    words: { units: [{ units: 1 }, { units: 36 }] },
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
