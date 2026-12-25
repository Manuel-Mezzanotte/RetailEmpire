// I dati con cui si provano le frasi di src/text/it/bars.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { bars as texts } from '@/text'
import type { Examples } from '../check'

export const bars: Examples<typeof texts.it> = {}
