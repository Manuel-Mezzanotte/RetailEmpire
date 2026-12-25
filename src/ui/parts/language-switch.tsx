'use client'

import { LANGUAGES, parts } from '@/text'
import { setLanguage, useLanguage, useTexts } from '../language'
import { leaveAfterClick } from './button'

/** Le due lingue, scritte ognuna a modo suo (SC-184). Sceglierne una vale subito (SC-185). */
export function LanguageSwitch() {
  const now = useLanguage(), { words } = useTexts(parts)
  return (
    <div role="group" aria-label={words.language} className="flex gap-1">
      {LANGUAGES.map(({ language, name }) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={language === now}
          onClick={(event) => {
            leaveAfterClick(event)
            setLanguage(language)
          }}
          className="min-h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {name}
        </button>
      ))}
    </div>
  )
}
