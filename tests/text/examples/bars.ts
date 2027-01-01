// I dati con cui si provano le frasi di src/text/it/bars.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { bars as texts } from '@/text'
import type { Examples } from '../check'

/** Le 11:24 del giorno 34, che è un sabato (SC-29). */
const minute = 33 * 1_440_000 + 684_000

export const bars: Examples<typeof texts.it> = {
  top: {
    words: {
      level: [{ level: 12 }],
      xp: [{ xp: 1_450, needed: 2_000 }],
      points: [{ points: 4 }],
      reached: [{ level: 2 }],
      received: [{ points: 1 }, { points: 2 }],
      time: [{ minute, day: 34 }],
      day: [{ day: 34 }],
      year: [{ year: 2 }],
    },
  },
  opening: {
    buttons: { skip: [{ at: 1_920_000, days: 0 }, { at: 1_920_000, days: 1 }, { at: 3_360_000, days: 2 }] },
    words: {
      opensDay: [{ day: null }, { day: 2 }],
      closesDay: [{ day: null }, { day: 3 }],
      atHour: [{ at: 1_920_000 }],
      day: [{ day: 3 }],
      shortDay: [{ day: 3 }],
      slot: [{ from: 480, to: 780 }, { from: 900, to: 1_440 }],
      openFor: [{ time: 720_000 }, { time: 570_000 }, { time: 60_000 }],
      closedFor: [{ time: 120_000 }, { time: 30_000 }],
      step: [{ at: 480, opens: true, later: false }, { at: 1_200, opens: false, later: true }],
      remove: [{ from: 480, to: 780 }],
      join: [{ from: 780, to: 900 }],
      arriving: [{ crates: 2, parcels: 0 }, { crates: 1, parcels: 0 }, { crates: 0, parcels: 1 }, { crates: 2, parcels: 3 }],
      toBuild: [{ toBuild: 1 }, { toBuild: 3 }],
      tasks: [{ tasks: 1 }, { tasks: 11 }],
      until: [{ at: 1_920_000, now: 1_200_000 }, { at: 3_360_000, now: 660_000 }],
    },
  },
  placing: {
    words: {
      price: [{ price: 15_000, after: 75_000 }, { price: 15_000, after: 100 }],
      another: [{ price: 60_000, after: 30_000 }, { price: 60_000, after: 100 }],
      arrives: [{ delivery: 60_000, building: 15_000 }],
    },
  },
  walls: {
    words: {
      instead: [{ pieces: ['structure-wall-with-window'], back: 1_500 }, { pieces: ['structure-wall', 'structure-wall'], back: 0 }, { pieces: ['structure-window', 'structure-wall'], back: 12_000 }],
      insteadMany: [{ count: 2, back: 18_400 }],
      placed: [{ placed: 1, spent: 6_000 }, { placed: 3, spent: 18_000 }, { placed: 2, spent: 0 }, { placed: 2, spent: -4_000 }],
    },
  },
  tasks: {
    words: {
      task: [
        { work: 'build', on: { id: 7, model: 'wall-shelf-small', number: 2 } },
        { work: 'restockProduct', on: { product: 'spaghetti' } },
        { work: 'store', on: null },
        { work: 'takeBack', on: { id: 7, model: 'gondola-small', number: 1 } },
      ],
    },
  },
  pointer: {
    words: {
      onShelf: [{ product: 'butter', units: 12, holds: 30 }],
      inLine: [{ line: 3 }],
      crates: [{ crates: 3 }, { crates: 1 }],
      truck: [{ aboard: 0 }, { aboard: 1 }, { aboard: 14 }],
    },
  },
}
