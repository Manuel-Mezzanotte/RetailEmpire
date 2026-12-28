// I dati con cui si provano le frasi di src/text/it/tablet.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { tablet as texts } from '@/text'
import type { Examples } from '../check'

export const tablet: Examples<typeof texts.it> = {
  build: {
    words: {
      items: [{ items: 8 }, { items: 1 }],
      cells: [{ cells: 1 }, { cells: 2 }],
      tints: [{ tints: 26 }],
      products: [{ products: 1 }, { products: 10 }],
      shelf: [{ product: 'fresh-milk', units: 30 }],
      shelves: [{ shelves: 5, product: 'fresh-milk', units: 8 }],
      modules: [{ shelves: 2, product: 'fresh-milk', units: 80 }],
      bags: [{ units: 500 }, { units: 1 }],
    },
  },
  products: {
    buttons: {
      pay: [{ total: 3_450 }, { total: 123_456_789 }],
    },
    words: {
      have: [{ crate: 20, have: 12, coming: 20 }, { crate: 24, have: 0, coming: 0 }],
      crates: [{ crates: 2 }, { crates: 1 }],
      units: [{ units: 40 }, { units: 1 }],
      goods: [{ crates: 2, units: 44 }, { crates: 1, units: 20 }],
      inCart: [{ crates: 2, goods: 3_200 }, { crates: 1, goods: 2_000 }],
      less: [{ product: 'spaghetti' }],
      more: [{ product: 'spaghetti' }],
      // lo stesso giorno, e il giorno dopo
      arrives: [{ crates: 2, at: 640_000, now: 520_000 }, { crates: 1, at: 1_520_000, now: 1_400_000 }],
      goes: [{ stockroom: 2, dock: 0 }, { stockroom: 1, dock: 0 }, { stockroom: 0, dock: 2 }, { stockroom: 0, dock: 1 }, { stockroom: 12, dock: 2 }],
      lacking: [{ product: 'fresh-milk', category: 'refrigeration' }, { product: 'rice', category: 'shelving' }, { product: 'paper-bags', category: 'checkouts' }, { product: 'rice', category: 'counters' }],
      shortCheckout: [{ after: 8_000 }],
      shortGoods: [{ after: 600 }],
      shortBags: [{ after: 600 }],
      line: [{ product: 'spaghetti', crates: 2 }, { product: 'penne', crates: 1 }],
      arrivesAt: [{ at: 640_000, now: 520_000 }, { at: 1_520_000, now: 1_400_000 }],
      timeLeft: [{ left: 100_000 }, { left: 0 }],
      // lo stesso giorno, il giorno dopo, e già sul camion senza che ci sia posto
      arriving: [{ units: 24, arrives: 640_000, now: 520_000 }, { units: 1, arrives: 1_520_000, now: 1_400_000 }, { units: 12, arrives: 520_000, now: 520_000 }, { units: 1, arrives: 500_000, now: 520_000 }],
      roomLeft: [{ free: 5_000, space: 20_000 }, { free: 0, space: 20_000 }, { free: 66_600, space: 100_000 }],
    },
  },
}
