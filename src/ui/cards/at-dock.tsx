'use client'

import { useState } from 'react'
import { getGoods } from '@/catalog'
import type { Keeps } from '@/shared/catalog'
import type { DockPage } from '@/shared/pages/dock'
import { cards, type SpokenReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useTexts } from '../language'
import { ButtonRow, OnIt } from './button-row'
import { Room } from './room'

interface AtDockProps {
  readonly page: DockPage
  /** È la mossa che ci si aspetta: lo preme anche Invio (SC-165). */
  readonly isMain: boolean
  /** Che merce tiene lo scaffale di cui si guarda la scheda: per quella, nel retro, uno scaffale c'è. */
  readonly here?: Keeps | null
}
/** «Porta in magazzino» (ME-46), nella scheda dello scarico e in quelle degli scaffali del retro; mentre lo si fa, la riga che lo dice (SC-57). */
export function Store({ page: { crates, coming, can }, isMain, here, isSmall = false }: AtDockProps & { readonly isSmall?: boolean }) {
  const { buttons, words } = useTexts(cards).dock, needs = [...new Set(crates.flatMap((crate) => crate?.product ?? []))].map((product) => ({ code: 'rack.needed', product, keeps: getGoods(product).keeps } as const))
  // perché potrebbe spegnersi: lo scarico si svuota, o ciò che resta non ha un posto. I pezzi qui sono solo una lunghezza
  const could: readonly SpokenReason[] = [{ code: 'store.nothing' }, { code: 'takeBack.noRoom', units: 999 }, ...needs.filter(({ keeps }) => keeps !== here)]
  const look = isSmall ? { size: 'small', className: 'text-sm' } as const : {}
  return (
    <ButtonRow why={can.store} could={could}>
      {(reason) => coming
        ? <OnIt isSmall={isSmall}>{words.storing}</OnIt>
        : <CommandButton {...look} main={isMain} tone={isMain ? 'main' : 'quiet'} command={{ do: 'owner.work', work: { kind: 'store' } }} can={can.store} whyIn={reason}>{buttons.store}</CommandButton>}
    </ButtonRow>
  )
}

/**
 * Nella scheda di uno scaffale del retro: quanti colli aspettano allo scarico, e «Porta in magazzino». Chi dà un modulo a un prodotto si aspetta
 * di mandare a prenderlo da qui (ME-46). Senza niente allo scarico non c'è; una volta comparso resta, e la scheda non si muove più.
 */
export function AtDock(props: AtDockProps) {
  const { page } = props, { words } = useTexts(cards).dock, crates = page.crates.filter((crate) => crate !== null).length, isThere = crates > 0 || page.coming, [wasThere, setWasThere] = useState(isThere)
  if (isThere && !wasThere) setWasThere(true)
  if (!isThere && !wasThere) return null
  return (
    <div className="flex flex-col gap-1 pt-1">
      <Room sentences={[words.waiting({ crates: page.crates.length })]}>{crates > 0 && words.waiting({ crates })}</Room>
      <Store {...props} isSmall />
    </div>
  )
}
