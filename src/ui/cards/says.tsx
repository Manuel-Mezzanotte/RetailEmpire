'use client'

import type { Saying } from '@/shared/pages/saying'
import { sayCard } from '@/text'
import { useLanguage } from '../language'
import { Linked } from './linked'
import { Room } from './room'

interface SaysProps {
  readonly children: Saying
  /** Ciò che si potrebbe leggere fra poco, senza che chi gioca tocchi niente: il posto c'è già. */
  readonly could?: readonly Saying[]
}
/** Che cosa succede adesso (SC-56): la prima riga di ogni scheda. */
export function Says({ children: says, could = [] }: SaysProps) {
  const language = useLanguage(), sentence = sayCard(says, language)
  return (
    <div className="font-semibold">
      <Room sentences={[sentence, ...could.map((one) => sayCard(one, language))]}>
        <Linked product={'product' in says ? says.product : null} furniture={'furniture' in says ? says.furniture : undefined}>{sentence}</Linked>
      </Room>
    </div>
  )
}
