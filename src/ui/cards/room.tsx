'use client'

import { useState, type ReactNode } from 'react'

interface RoomProps {
  /** Le frasi che qui si possono leggere, una alla volta. */
  readonly sentences: readonly string[]
  /** Quella di adesso, o niente. */
  readonly children: ReactNode
}

/** Quante se ne ricordano, delle più lunghe: quale va su più righe lo decide la larghezza, non il numero di lettere. */
const KEPT = 4
/**
 * Tiene il posto della più lunga, anche dopo che non si può più leggere: quando una frase prende il posto di un'altra, o se ne va, ciò che sta
 * sotto resta dov'è, e nessun pulsante scappa da sotto il puntatore. Le altre frasi non si vedono e non si sentono: sono solo un'altezza.
 */
export function Room({ sentences, children }: RoomProps) {
  const [before, setBefore] = useState<readonly string[]>([]), kept = [...new Set([...before, ...sentences])].sort((one, other) => other.length - one.length).slice(0, KEPT)
  if (kept.some((sentence) => !before.includes(sentence))) setBefore(kept)
  return (
    <span className="grid min-w-0 *:[grid-area:1/1]">
      {[...new Set([...kept, ...sentences])].map((text) => <span key={text} aria-hidden data-text={text} className="invisible before:content-[attr(data-text)]" />)}
      <span>{children}</span>
    </span>
  )
}
