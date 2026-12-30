// I dati con cui si provano le frasi di src/text/it/saves.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { saves as texts } from '@/text'
import type { Examples } from '../check'

/** Via Roma, giorno 34, sabato 15:00, 30.120 € (PA-97). */
const VIA_ROMA = { shop: 'Via Roma', now: 48_420_000, balance: 3_012_000 }
/** Giorno 12, venerdì 07:30 (PA-97). */
const FRIDAY = { now: 16_290_000 }
/** Un momento vero: il 25 dicembre 2026, 15:05. */
const CHRISTMAS = { year: 2026, month: 11, day: 25, minutes: 905 }

export const saves: Examples<typeof texts.it> = {
  menu: { words: { last: [VIA_ROMA] } },
  late: { words: { missing: [{ now: 48_202_000 }], which: [{ n: 1, all: 3 }], missingAll: [{ copies: 2 }] } },
  apart: { words: { erased: [{ slot: 2 }], keptIn: [{ slot: 3 }] } },
  window: { words: { savedAt: [CHRISTMAS] } },
  access: { refusals: { another: [{ username: 'luca-89' }] } },
  slots: { words: { slot: [{ slot: 2 }], unnamed: [FRIDAY], moment: [VIA_ROMA], date: [CHRISTMAS] } },
  erase: { words: { slot: [{ slot: 2 }], question: [{ copies: 1 }, { copies: 3 }] }, buttons: { erase: [{ copies: 1 }, { copies: 3 }] } },
  page: { words: { last: [CHRISTMAS], saveIn: [{ slot: 1 }, { slot: 2 }] } },
  room: {
    words: { game: [VIA_ROMA], back: [FRIDAY], lost: [{ ...VIA_ROMA, name: '' }, { ...VIA_ROMA, name: 'Prima del nuovo piano' }] },
    buttons: { keepIn: [{ slot: 2 }, { slot: 3 }], goBack: [FRIDAY] },
  },
}
