// I dati con cui si provano le frasi di src/text/it/finance.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { finance as texts } from '@/text'
import type { Examples } from '../check'

const fridge = { id: 42, model: 'fridge-double-door', number: 1 }

export const finance: Examples<typeof texts.it> = {
  words: { day: [{ day: 34 }] },
  account: {
    words: {
      moneyToday: [{ day: 34 }],
      moneyOf: [{ day: 33 }],
      totalOf: [{ day: 33 }],
      shortDay: [{ day: 33 }],
      receipts: [{ receipts: 1 }, { receipts: 80 }],
      without: [{ customers: 1 }, { customers: 14 }],
      customerCount: [{ customers: 1 }, { customers: 12 }],
      lastMissing: [{ product: 'fresh-milk' }],
      lastPrice: [{ product: 'fresh-milk' }],
      closing: [{ customers: 2 }, { customers: 1 }],
    },
  },
  moment: {
    words: {
      last: [{ at: 47_572_000 }],
      shelf: [{ furniture: fridge, place: 'terzo ripiano a destra' }, { furniture: fridge, place: '' }],
      goods: [{ inStockroom: 24, atDock: 0 }, { inStockroom: 1, atDock: 12 }],
      price: [{ price: 300, most: 280 }],
    },
    owner: {
      words: {
        'owner.build': [{ furniture: fridge }],
        'owner.restock': [{ product: 'butter' }],
        'owner.takeBack': [{ product: 'butter' }],
        'owner.putBack': [{ product: 'butter' }],
        'owner.store': [{ product: 'butter' }],
        'owner.serve': [{ furniture: { id: 60, model: 'checkout-compact', number: 1 } }],
        'owner.finishing': [{ furniture: { id: 60, model: 'checkout-compact', number: 1 } }],
      },
    },
  },
  ledger: {
    buttons: { show: [{ what: 'Banco frigo' }] },
    words: { today: [{ day: 34 }], day: [{ day: 33 }], receipts: [{ receipts: 1 }, { receipts: 80 }], from: [{ at: 47_572_000 }], left: [{ after: 1_109_440 }, { after: -1_250 }], ordered: [{ products: 3, crates: 4 }, { products: 1, crates: 1 }] },
  },
  prices: { words: { priceOf: [{ product: 'fresh-milk' }], less: [{ product: 'fresh-milk' }], more: [{ product: 'fresh-milk' }], toAdvised: [{ product: 'fresh-milk' }] } },
}
