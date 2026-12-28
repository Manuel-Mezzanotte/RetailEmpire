'use client'

import { LANGUAGES, parts } from '@/text'
import { setLanguage, useLanguage, useTexts } from '../language'
import { Segments } from './segments'

/** Le due lingue, scritte ognuna a modo suo (SC-184). Sceglierne una vale subito (SC-185). */
export function LanguageSwitch() {
  return <Segments small label={useTexts(parts).words.language} all={LANGUAGES.map(({ language, name }) => ({ id: language, name, lang: language }))} chosen={useLanguage()} onChoose={setLanguage} />
}
