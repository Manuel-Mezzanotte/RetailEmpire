// I dati con cui si provano le frasi di src/text/it/tablet.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { tablet as texts } from '@/text'
import type { Examples } from '../check'

export const tablet: Examples<typeof texts.it> = {
  build: {
    words: {
      missing: [{ missing: 36_000 }, { missing: 100 }],
      cells: [{ cells: 1 }, { cells: 2 }],
      tints: [{ tints: 26 }],
      products: [{ products: 1 }, { products: 10 }],
      pieces: [{ units: 8, product: 'fresh-milk' }, { units: 1, product: 'penne' }, { units: 42, product: 'apples' }],
      perShelf: [{ product: 'fresh-milk', shelves: 15 }, { product: 'penne', shelves: 1 }],
      perBin: [{ product: 'apples', bins: 4 }, { product: 'apples', bins: 1 }],
      perModule: [{ product: 'penne' }],
      bags: [{ units: 500 }, { units: 1 }],
      basket: [{ units: 12 }],
      appeal: [{ points: 3 }, { points: 16 }],
      trip: [{ building: 45_000 }, { building: 0 }],
      after: [{ after: 29_000 }],
      missingAll: [{ missing: 136_000 }, { missing: 100 }],
    },
  },
  products: {
    buttons: {
      pay: [{ total: 3_450 }, { total: 123_456_789 }],
      backTo: [{ advised: 110 }],
      orderUnits: [{ units: 60 }],
    },
    words: {
      have: [{ crate: 20, have: 12, product: 'apples' }, { crate: 1, have: 0, product: 'penne' }],
      crates: [{ crates: 2 }, { crates: 1 }],
      units: [{ units: 40, product: 'penne' }, { units: 1, product: 'apples' }, { units: 18, product: 'bananas' }, { units: 1, product: 'bananas' }, { units: 24, product: 'strawberries' }, { units: 1, product: 'strawberries' }],
      products: [{ products: 10 }, { products: 1 }],
      first: [{ product: 'spaghetti' }],
      less: [{ product: 'spaghetti' }],
      more: [{ product: 'spaghetti' }],
      // lo stesso giorno, e il giorno dopo
      arrives: [{ at: 640_000, now: 520_000 }, { at: 1_520_000, now: 1_400_000 }],
      arrivesPart: [{ crates: 2, at: 640_000, now: 520_000 }, { crates: 1, at: 1_520_000, now: 1_400_000 }],
      goesPart: [{ crates: 7, fit: 6 }, { crates: 7, fit: 1 }],
      goes: [{ stockroom: 2, dock: 0 }, { stockroom: 1, dock: 0 }, { stockroom: 0, dock: 2 }, { stockroom: 0, dock: 1 }, { stockroom: 12, dock: 2 }],
      lacking: [{ product: 'fresh-milk', category: 'refrigeration' }, { product: 'rice', category: 'shelving' }, { product: 'paper-bags', category: 'checkouts' }, { product: 'rice', category: 'counters' }],
      lackingMany: [{ products: 7, category: 'shelving' }, { products: 2, category: 'refrigeration' }, { products: 12, category: 'counters' }],
      shortCheckout: [{ after: 8_000 }],
      shortGoods: [{ after: 600 }],
      shortBags: [{ after: 600 }],
      line: [{ product: 'rice', crates: 2 }, { product: 'flour', crates: 1 }],
      arrivesAt: [{ at: 640_000, now: 520_000 }, { at: 1_520_000, now: 1_400_000 }],
      arrivesIn: [{ left: 100_000 }, { left: 1_000 }],
      // lo stesso giorno, il giorno dopo, e già sul camion senza che ci sia posto
      arriving: [{ units: 24, arrives: 640_000, now: 520_000 }, { units: 1, arrives: 1_520_000, now: 1_400_000 }, { units: 12, arrives: 520_000, now: 520_000 }, { units: 1, arrives: 500_000, now: 520_000 }],
      // «il 25%», «lo 0%», «l’8%», «l’81%»
      roomLeft: [{ free: 5_000, space: 20_000 }, { free: 0, space: 20_000 }, { free: 8_000, space: 100_000 }, { free: 81_600, space: 100_000 }],
      filled: [{ units: 60, holds: 125 }],
      upTo: [{ units: 100 }],
      onlyLater: [{ product: 'rice' }],
      youHave: [{ units: 30 }],
      carried: [{ units: 12 }],
      withCustomers: [{ units: 3 }],
      soldToday: [{ units: 14 }, { units: 1 }],
      soldInWeek: [{ units: 96 }, { units: 1 }],
      minimumOf: [{ min: 20 }],
      reorderCount: [{ products: 3 }, { products: 1 }],
      freeModules: [{ modules: 6 }, { modules: 1 }, { modules: 0 }],
      outOf: [{ space: 80 }],
      whereToPut: [{ product: 'spaghetti' }, { product: 'eggs' }],
      noPlaceFor: [{ product: 'chickpeas' }, { product: 'olive-oil' }],
      fitHere: [{ units: 125 }, { units: 1 }],
    },
  },
}
