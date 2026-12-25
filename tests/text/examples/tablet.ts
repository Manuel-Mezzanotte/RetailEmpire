// I dati con cui si provano le frasi di src/text/it/tablet.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { tablet as texts } from '@/text'
import type { Examples } from '../check'

export const tablet: Examples<typeof texts.it> = {}
