// Il motivo di un rifiuto, detto nella lingua di chi gioca. Le regole mandano solo il codice con i suoi dati (docs/TECNICA.md, 6).
import type { Reason } from '../shared/reasons'
import { reasons as english } from './en/reasons'
import type { Language } from './format'
import { reasons as italian } from './it/reasons'
import type { ReasonTexts } from './sentences'

/** Un motivo che ha una frase. `impossible` non ce l'ha: se arriva è un difetto del tablet, e la pagina chiama `report()`. */
export type SpokenReason = Exclude<Reason, { readonly code: 'impossible' }>

const TEXTS: Readonly<Record<Language, ReasonTexts>> = { it: italian, en: english }

export function sayReason(reason: SpokenReason, language: Language): string {
  // TypeScript non può legare da sé il codice ai suoi dati: li tiene insieme il tipo di `reason`
  const text = TEXTS[language][reason.code] as string | ((data: SpokenReason) => string)
  return typeof text === 'string' ? text : text(reason)
}
