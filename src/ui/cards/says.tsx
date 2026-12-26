'use client'

import { useState } from 'react'
import type { Saying } from '@/shared/pages/saying'
import { sayCard } from '@/text'
import { useLanguage } from '../language'
import { Room } from './room'

/**
 * Che cosa succede adesso (SC-56), in una scheda che cambia da sola di continuo. Il posto della frase più lunga letta finora resta: quando ne
 * arriva una più corta, ciò che sta sotto non risale sotto il puntatore.
 */
export function Says({ children: says }: { readonly children: Saying }) {
  const sentence = sayCard(says, useLanguage()), [longest, setLongest] = useState(sentence)
  if (sentence.length > longest.length) setLongest(sentence)
  return <p className="font-semibold"><Room sentences={[longest]}>{sentence}</Room></p>
}
