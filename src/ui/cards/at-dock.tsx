'use client'

import { useState } from 'react'
import type { DockPage } from '@/shared/pages/dock'
import { cards } from '@/text'
import { useTexts } from '../language'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { OnIt, OwnerButton } from './main-button'

/** «Porta in magazzino» (ME-46), nella scheda dello scarico e in quelle degli scaffali del retro; mentre lo si fa, la riga che lo dice (SC-57). */
export function Store({ page: { coming, can } }: { readonly page: DockPage }) {
  const { buttons, words } = useTexts(cards).dock
  return coming ? <OnIt>{words.storing}</OnIt> : <OwnerButton command={{ do: 'owner.work', work: { kind: 'store' } }} can={can.store}>{buttons.store}</OwnerButton>
}

export const cratesAt = ({ crates }: DockPage): number => crates.filter((crate) => crate !== null).length
/** Se allo scarico c'è della merce. Comparsa, la sua tessera resta: svuotandolo la scheda non si muove. */
export function useWaits(page: DockPage | null | undefined): boolean {
  const isThere = !!page && (cratesAt(page) > 0 || page.coming), [wasThere, setWasThere] = useState(isThere)
  if (isThere && !wasThere) setWasThere(true)
  return isThere || wasThere
}

/** Nella scheda di uno scaffale del retro, quanti colli aspettano allo scarico: chi dà un modulo a un prodotto si aspetta di mandare a prenderlo da qui (ME-46). */
export function AtDock({ page }: { readonly page: DockPage }) {
  const { words } = useTexts(cards).dock
  return (
    <Tile className="flex items-center gap-3.25 p-1.75">
      <Picture className="h-13.5 w-21.5 shrink-0 low:h-8.5"><Photo of="crates" /></Picture>
      <b className="strong text-lg leading-tight">{words.waiting({ crates: cratesAt(page) })}</b>
    </Tile>
  )
}
