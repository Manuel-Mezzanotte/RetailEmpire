// I dati con cui si provano le frasi di src/text/it/tablet.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { tablet as texts } from '@/text'
import type { Examples } from '../check'

export const tablet: Examples<typeof texts.it> = {
  build: {
    words: {
      items: [{ items: 8 }, { items: 1 }],
      shelf: [{ product: 'fresh-milk', units: 30 }],
      shelves: [{ shelves: 5, product: 'fresh-milk', units: 8 }],
      modules: [{ shelves: 2, product: 'fresh-milk', units: 80 }],
      bags: [{ units: 500 }, { units: 1 }],
    },
  },
}
