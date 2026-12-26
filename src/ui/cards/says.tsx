'use client'

import { useState } from 'react'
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
/**
 * Che cosa succede adesso (SC-56): la prima riga di ogni scheda. Il posto della frase più lunga letta finora resta: quando ne arriva una più
 * corta, ciò che sta sotto non risale sotto il puntatore.
 */
export function Says({ children: says, could = [] }: SaysProps) {
  const language = useLanguage(), sentence = sayCard(says, language), [longest, setLongest] = useState(sentence)
  if (sentence.length > longest.length) setLongest(sentence)
  return (
    <div className="font-semibold">
      <Room sentences={[longest, ...could.map((one) => sayCard(one, language))]}>
        <Linked product={'product' in says ? says.product : null} furniture={'furniture' in says ? says.furniture : undefined}>{sentence}</Linked>
      </Room>
    </div>
  )
}
