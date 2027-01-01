// I dati con cui si provano le frasi di src/text/it/parts.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { parts as texts } from '@/text'
import type { Examples } from '../check'

export const parts: Examples<typeof texts.it> = {
  words: { explain: [{ about: 'Attrattiva' }], backTo: [{ page: 'Magazzino' }], used: [{ used: 20, most: 24 }] },
}
