'use client'

import type { ShownCopy } from '@/save/client'
import { parts, saves as texts } from '@/text'
import { Question } from '../game-page/question'
import { useTexts } from '../language'
import { Problem } from '../parts/problem'

interface BeforeSigningOutProps {
  /** Le copie che il sito non ha ancora: almeno una. */
  readonly waiting: readonly ShownCopy[]
  readonly doing: string | null
  readonly silent: boolean
  readonly onOut: () => void
  readonly onCancel: () => void
}
/** Uscendo dall'account con una copia ancora da mandare: resta qui, e parte quando rientra lo stesso account (PA-121). */
export function BeforeSigningOut({ waiting, doing, silent, onOut, onCancel }: BeforeSigningOutProps) {
  const { late: { words }, page } = useTexts(texts), { noAnswer } = useTexts(parts).words, [one, ...others] = waiting
  return (
    <Question
      title={others.length ? words.missingAll({ copies: waiting.length }) : words.missing(one.summary)} about={others.length ? words.stayAll : words.stays}
      answers={[{ text: page.buttons.leaveAnyway, main: true, doing, onClick: onOut }]} onCancel={onCancel}
    >
      {silent && <Problem>{noAnswer}</Problem>}
    </Question>
  )
}
