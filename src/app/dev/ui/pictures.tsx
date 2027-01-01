'use client'

import { useState, type ReactNode } from 'react'
import { COMPANY_TINTS } from '@/shared/tints'
import { PicturesFrom } from '@/ui'
import { createStudio } from '@/world'

/** Le miniature vere anche dove non c'è una partita aperta: le disegna lo stesso studio, con i primi due colori aziendali. Dura quanto la pagina, e se ne va con lei. */
export function Pictures({ children }: { readonly children: ReactNode }) {
  const [from] = useState(() => ({ studio: createStudio(), company: { symbol: 0, main: COMPANY_TINTS[0], second: COMPANY_TINTS[1] } }))
  return <PicturesFrom value={from}>{children}</PicturesFrom>
}
