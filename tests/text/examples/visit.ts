// I dati con cui si provano le frasi di src/text/it/visit.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { visit as texts } from '@/text'
import type { Examples } from '../check'

export const visit: Examples<typeof texts.it> = {
  words: {
    family: [{ people: 3 }],
    visits: [{ visits: 17 }, { visits: 1 }],
    inLine: [{ minutes: 16 }, { minutes: 1 }, { minutes: 0 }],
    foundOf: [{ found: 8, wanted: 12 }],
    thinks: { notFound: [{ product: 'fresh-milk' }, { product: 'eggs' }] },
  },
}
