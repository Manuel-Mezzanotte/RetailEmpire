'use client'

import type { Reason } from '@/shared/reasons'
import { sayReason, type SpokenReason } from '@/text'
import { useLanguage } from '../language'
import { Linked } from './linked'

/** «In lista» si legge sul pulsante, al posto del suo nome (SC-58); con `impossible` il pulsante non c'è (SC-54). */
export const isWritten = (why: Reason | null): why is SpokenReason => !!why && why.code !== 'impossible' && why.code !== 'work.listed'

/** Perché un pulsante è spento. Il nome di un prodotto porta alla sua pagina, dove lo si ordina (SC-E2). */
export function Why({ children: why }: { readonly children: Reason | null }) {
  const language = useLanguage()
  if (!isWritten(why)) return null
  return <Linked product={'product' in why ? why.product : null} furniture={'furniture' in why ? why.furniture : undefined}>{sayReason(why, language)}</Linked>
}
