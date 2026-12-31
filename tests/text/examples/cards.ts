// I dati con cui si provano le frasi di src/text/it/cards.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { cards as texts } from '@/text'
import type { Examples } from '../check'

const shelf = { id: 71, model: 'wall-shelf-small', number: 2 }
/** Le 20:00 del giorno 34, un sabato, e la mezzanotte con cui finisce. */
const EIGHT_PM = 33 * 1_440_000 + 20 * 60_000, MIDNIGHT = 34 * 1_440_000

export const cards: Examples<typeof texts.it> = {
  thing: {
    words: {
      paid: [{ paid: 125_000 }],
      atDock: [{ units: 24 }],
    },
  },
  shelves: {
    words: {
      door: [{ door: 2 }],
      then: [{ product: 'yogurt' }],
      onlyLater: [{ product: 'rice' }],
      several: [{ shelves: 1 }, { shelves: 5 }],
      outOf: [{ holds: 20 }, { holds: 1_000 }],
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
      upTo: [{ holds: 20 }],
      have: [{ units: 60 }],
      waiting: [{ units: 1, arriving: 0 }, { units: 60, arriving: 0 }, { units: 60, arriving: 24 }, { units: 60, arriving: 1 }, { units: 0, arriving: 24 }],
    },
  },
  wall: {
    words: {
      wide: [{ cells: 1 }, { cells: 2 }],
      wideHer: [{ cells: 1 }],
      refund: [{ back: 6_400 }, { back: 100 }],
      removing: [{ back: 32_000 }, { back: 100 }, { back: 0 }],
      between: [{ sides: ['sales', 'outside'] }, { sides: ['back', 'dock'] }, { sides: ['sales', 'back'] }, { sides: ['sales', 'sales'] }],
    },
  },
  sale: {
    buttons: { sellFor: [{ value: 4_500 }, { value: 1_037_550 }] },
    words: {
      toStockroom: [{ units: 1 }, { units: 27 }],
      toDock: [{ units: 1 }, { units: 20 }],
      goToStockroom: [{ units: 1 }, { units: 11 }],
      goToDock: [{ units: 1 }, { units: 11 }],
    },
  },
  checkout: {
    words: {
      inLine: [{ waiting: 0 }, { waiting: 1 }, { waiting: 12 }],
      since: [{ waited: 60_000 }, { waited: 240_000 }],
      outOf: [{ holds: 500 }, { holds: 2_000 }],
      receipts: [{ receipts: 0 }, { receipts: 1 }, { receipts: 41 }],
    },
  },
  dock: {
    words: {
      waiting: [{ crates: 0 }, { crates: 1 }, { crates: 6 }],
      freePart: [{ whole: 0 }, { whole: 66 }, { whole: 80 }],
    },
  },
  truck: {
    words: {
      crates: [{ crates: 1 }, { crates: 3 }],
      holding: [{ crates: 1 }, { crates: 2 }],
      aboard: [{ units: 1 }, { units: 24 }],
    },
  },
  owner: { words: { jobs: [{ jobs: 1 }, { jobs: 7 }] } },
  goods: {
    words: { units: [{ units: 1 }, { units: 36 }] },
  },
  says: {
    words: {
      'parcel.onTheWay': [{ left: 120_000 }, { left: 60_000 }],
      'parcel.toBuild': [{ left: 15_000 }, { left: 1_000 }],
      'product.missing': [{ product: 'butter' }],
      'checkout.unserved': [{ waiting: 1 }, { waiting: 3 }],
      'owner.build': [{ furniture: shelf }],
      'owner.restock': [{ product: 'butter' }],
      'owner.takeBack': [{ product: 'butter' }],
      'owner.putBack': [{ product: 'butter' }],
      'owner.store': [{ product: 'butter' }],
      'owner.serve': [{ furniture: { id: 60, model: 'checkout-compact', number: 1 } }],
      'owner.finishing': [{ furniture: { id: 60, model: 'checkout-compact', number: 1 } }],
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
