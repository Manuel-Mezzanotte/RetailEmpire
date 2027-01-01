// La prima riga di una scheda, nella lingua di chi gioca (SC-56). Le regole mandano solo il codice con i suoi dati (docs/TECNICA.md, 6).
import type { Saying } from '../shared/pages/saying'
import { cards as english } from './en/cards'
import type { Language } from './format'
import { cards as italian } from './it/cards'

const TEXTS = { it: italian, en: english }

export function sayCard(says: Saying, language: Language): string {
  // TypeScript non può legare da sé il codice ai suoi dati: li tiene insieme il tipo di `says`
  const text = TEXTS[language].says.words[says.code] as string | ((data: Saying) => string)
  return typeof text === 'string' ? text : text(says)
}
