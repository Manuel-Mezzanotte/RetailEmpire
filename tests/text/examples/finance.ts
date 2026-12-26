// I dati con cui si provano le frasi di src/text/it/finance.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { finance as texts } from '@/text'
import type { Examples } from '../check'

export const finance: Examples<typeof texts.it> = {
  account: {
    words: {
      day: [{ day: 34 }],
      missing: [{ customers: 5 }, { customers: 1 }],
      price: [{ customers: 3 }, { customers: 1 }],
      closing: [{ customers: 2 }, { customers: 1 }],
    },
  },
}
