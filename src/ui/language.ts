'use client'

// La lingua di chi gioca (SC-184, SC-185). Resta in questo browser e non nell'account (docs/tecnica/formati.md, 3).
import { useSyncExternalStore } from 'react'
import type { Language } from '../text'
import { report } from './report'

/** Come si chiama la scelta nella memoria del browser. */
const KEEP = 'language'

/** La lingua scelta; se non se n'è scelta una, l'italiano quando il browser è in italiano, altrimenti l'inglese (SC-184). */
export function languageOf(chosen: string | null, browser: string): Language {
  if (chosen === 'it' || chosen === 'en') return chosen
  return browser.toLowerCase().split('-')[0] === 'it' ? 'it' : 'en'
}

let now: Language | null = null
const listeners = new Set<() => void>()

function current(): Language { return (now ??= languageOf(remembered(), navigator.language)) }

function remembered(): string | null {
  try {
    return localStorage.getItem(KEEP)
  } catch (error) {
    // un browser può vietare la sua memoria: la lingua allora è la sua
    report(error)
    return null
  }
}

/** Cambia la lingua di tutto ciò che si vede, subito e senza ricaricare (SC-185). */
export function setLanguage(language: Language): void {
  now = language
  try {
    localStorage.setItem(KEEP, language)
  } catch (error) {
    // vale finché la pagina resta aperta
    report(error)
  }
  document.documentElement.lang = language
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // chi legge la pagina ad alta voce deve sapere con che lingua farlo
  document.documentElement.lang = current()
  return () => listeners.delete(listener)
}

/** La lingua di adesso. Il server non la sa: ciò che contiene delle parole sta dentro `InBrowser`. */
export const useLanguage = (): Language => useSyncExternalStore(subscribe, current, () => 'it')

/** I testi di un argomento nella lingua di adesso: `const { buttons, words } = useTexts(entry)`. */
export const useTexts = <Texts>(topic: Readonly<Record<Language, Texts>>): Texts => topic[useLanguage()]
