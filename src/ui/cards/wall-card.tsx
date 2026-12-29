'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { BuildPage } from '@/shared/pages/build'
import type { WallPage } from '@/shared/pages/wall'
import { cards, parts } from '@/text'
import { CommandButton } from '../game/command-button'
import type { Open, Subject } from '../game/controls'
import { useControls, usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { usePageName } from '../parts/back'
import { Amount } from '../parts/amount'
import { Button } from '../parts/button'
import { RowButton, Why } from './button-row'
import { Frame, useCardPage } from './frame'

type Wall = Extract<Subject, { readonly wall: unknown }>

/** La scheda di un pezzo di muro (SC-59). «Demolisci» chiede al posto suo (SC-45); tolto un pezzo il muro si richiude, e la scheda è del muro (CO-30). */
export function WallCard({ of }: { readonly of: Wall }) {
  const { open } = useControls(useShop()), page = useCardPage<WallPage>({ page: 'wall', of: of.wall }), { words } = useTexts(cards).wall, language = useLanguage()
  // il clic e il pezzo di cui si chiede: se intanto lì ce n'è un altro la domanda non vale più. `keys`: ci si è arrivati con la tastiera
  const [asked, setAsking] = useState<{ readonly open: Open; readonly piece: CatalogId; readonly on: boolean; readonly keys: boolean } | null>(null)
  const asking = asked?.open === open && asked.piece === page?.piece ? asked : null, isAsking = asking?.on === true, back = (): void => setAsking(asking && { ...asking, on: false })
  // Esc torna alla scheda, e non la chiude
  useKeys('confirm', ({ key }) => {
    if (key !== 'Escape' || !isAsking) return false
    back()
    return true
  })
  if (!page) return null
  return (
    <Frame of={of} name={page.door ? words[page.door] : nameOf(page.piece)[language]} bottom={isAsking ? <Removal page={page} onCancel={back} /> : (
      <WallActions
        of={of} page={page} takesFocus={asking?.keys === true}
        // dopo un clic del mouse nessun pulsante resta scelto (SC-167)
        onRemove={() => setAsking({ open, piece: page.piece, on: true, keys: document.activeElement instanceof HTMLButtonElement })}
      />
    )}>
      {isAsking ? <RemovalQuestion page={page} /> : <WallFacts page={page} />}
    </Frame>
  )
}

/** Quanto è largo; di una porta, o di un pezzo fra due stanze, anche che cosa divide. */
export function WallFacts({ page: { width, door, sides } }: { readonly page: WallPage }) {
  const { words } = useTexts(cards).wall, isWithin = !sides.includes('outside')
  return (
    <>
      <p>{words.width({ cells: width })}</p>
      {/* prima la stanza, poi ciò che le sta oltre: come la si dice */}
      {(door || isWithin) && <p>{words.between({ sides: sides[0] === 'outside' ? [sides[1], sides[0]] : sides })}</p>}
    </>
  )
}

interface WallActionsProps {
  readonly of: Wall
  readonly page: WallPage
  readonly onRemove: () => void
  /** Si torna dalla domanda, aperta con la tastiera: si riparte da «Demolisci». */
  readonly takesFocus: boolean
}
/** Ciò che se ne può fare. «Sposta» e «Demolisci» stanno in fondo, come «Sposta» e «Vendi» di un arredo; un pezzo che nella fase 1 non si tocca ha solo «Dipingi» (SC-54). */
export function WallActions({ of, page: { piece, edge, can }, onRemove, takesFocus }: WallActionsProps) {
  const shop = useShop(), { controls, company } = shop, { buttons } = useTexts(cards).wall, { move } = useTexts(cards).thing.buttons, name = usePageName(), id = useId(), last = useRef<HTMLSpanElement>(null)
  // si comincia con un altro pezzo in mano: quale, si sceglie poi dalla barra in basso (decisione 68)
  const other = usePage<BuildPage>(shop, { page: 'build' })?.walls.find((item) => item.piece !== piece)
  useLayoutEffect(() => { if (takesFocus) last.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  const look = { size: 'small', tone: 'quiet', className: 'text-sm', reason: id } as const
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-2">
        <RowButton {...look} can={can.change} onClick={() => { if (other) controls.buildWall(other.piece, other.price) }}>{buttons.change}</RowButton>
        <RowButton {...look} can={null} onClick={() => controls.paint([of], company.main, name)}>{buttons.paint}</RowButton>
      </div>
      {can.remove?.code !== 'impossible' && (
        <div className="flex min-h-9 items-center gap-2">
          <RowButton {...look} can={can.move} onClick={() => controls.moveWall(piece, edge)}>{move}</RowButton>
          <div id={id} className="min-w-0 flex-1 text-right text-sm/tight text-balance text-muted-foreground"><Why>{can.remove ?? can.change ?? can.move}</Why></div>
          <span ref={last} className="inline-flex"><RowButton {...look} can={can.remove} onClick={onRemove}>{buttons.remove}</RowButton></span>
        </div>
      )}
    </div>
  )
}

/** La domanda di «Demolisci»: quanto torna (CO-35). Finché si legge, nel negozio quel pezzo è rosso (SC-45). */
export function RemovalQuestion({ page: { edge, back } }: { readonly page: WallPage }) {
  const { controls } = useShop(), { wall, sale } = useTexts(cards), id = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    controls.previewRemoval(edge)
    return () => controls.previewRemoval(null)
  }, [controls, edge])
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <h3 id={id} className="font-semibold">{wall.words.question}</h3>
      <p className="text-lg font-semibold">{back === 0 ? sale.words.nothing : <>{sale.words.back} <Amount cents={back} /></>}</p>
    </div>
  )
}

/** «Annulla» e «Demolisci» (SC-05). Se intanto non si può più, sotto si legge perché (SC-07). */
function Removal({ page: { edge, back, can }, onCancel }: { readonly page: WallPage; readonly onCancel: () => void }) {
  const { buttons } = useTexts(cards).wall, { cancel } = useTexts(parts).buttons, reason = useId()
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button tone="quiet" onClick={onCancel}>{cancel}</Button>
        <CommandButton main command={{ do: 'wall.remove', at: edge, value: back }} can={can.remove} whyIn={reason}>{buttons.remove}</CommandButton>
      </div>
      {can.remove && <div id={reason} className="text-right text-sm text-muted-foreground"><Why>{can.remove}</Why></div>}
    </div>
  )
}
