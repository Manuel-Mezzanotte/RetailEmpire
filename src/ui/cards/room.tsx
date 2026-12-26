import type { ReactNode } from 'react'

interface RoomProps {
  /** Le frasi che qui si possono leggere, una alla volta. */
  readonly sentences: readonly string[]
  /** Quella di adesso, o niente. */
  readonly children: ReactNode
}

/**
 * Tiene il posto della più lunga: quando una frase prende il posto di un'altra, o se ne va, ciò che sta sotto resta dov'è, e nessun pulsante
 * scappa da sotto il puntatore. Le altre frasi non si vedono e non si sentono: sono solo un'altezza.
 */
export function Room({ sentences, children }: RoomProps) {
  return (
    <span className="grid min-w-0 *:[grid-area:1/1]">
      {[...new Set(sentences)].map((text) => <span key={text} aria-hidden data-text={text} className="invisible before:content-[attr(data-text)]" />)}
      <span>{children}</span>
    </span>
  )
}
