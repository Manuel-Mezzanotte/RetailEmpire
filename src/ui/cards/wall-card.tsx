'use client'

import { Hammer, PaintRoller } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { WallPage, WallSwap } from '@/shared/pages/wall'
import { TINTS } from '@/shared/tints'
import { cards, format, parts, sayReason } from '@/text'
import { CommandButton } from '../game/command-button'
import type { Open, Subject } from '../game/controls'
import { Miniature } from '../game/miniature'
import { useControls, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { usePageName } from '../parts/back'
import { Button } from '../parts/button'
import { Icon } from '../parts/icon'
import { Tile, TileButton } from '../parts/tile'
import { Actions, move, useCommand } from './actions'
import { Foot } from './foot'
import { Bottom, Frame, useCardPage } from './frame'
import { Returned } from './sale-question'
import { isWritten, Why } from './why'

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
  const name = page.door ? words[page.door] : nameOf(page.piece)[language]
  return (
    <Frame of={of} name={name} back={isAsking ? { name, go: back } : null} bottom={isAsking ? <Removal page={page} onCancel={back} /> : (
      <WallActions
        of={of} page={page} takesFocus={asking?.keys === true}
        // dopo un clic del mouse nessun pulsante resta scelto (SC-167)
        onRemove={() => setAsking({ open, piece: page.piece, on: true, keys: document.activeElement instanceof HTMLButtonElement })}
      />
    )}>
      {isAsking ? <RemovalQuestion page={page} /> : <><WallFacts page={page} /><Swaps page={page} /></>}
    </Frame>
  )
}

/** Le vetrate e le porte sono larghe, un muro è largo: l'inglese non cambia. */
const ITS_A_SHE: readonly CatalogId[] = ['structure-window', 'structure-interior-door']

/** Com'è e quanto è largo; di una porta anche chi ci passa, e di un pezzo fra due stanze che cosa divide. */
export function WallFacts({ page: { piece, width, door, sides } }: { readonly page: WallPage }) {
  const { words } = useTexts(cards).wall, wide = ITS_A_SHE.includes(piece) ? words.wideHer : words.wide
  const about = door === 'entrance' ? words.customers : door === 'loading' ? words.goods : sides.includes('outside') ? null : words.between({ sides })
  return (
    <Tile className="grid grid-cols-[172px_minmax(0,1fr)] items-center gap-4 p-2">
      <Miniature model={piece} className="h-26" />
      <div className="pr-2 leading-[1.25]"><b className="strong text-[21px]">{wide({ cells: width })}</b>{about && <span className="block text-muted-foreground">{about}</span>}</div>
    </Tile>
  )
}

const NAMES = { 'structure-wall': 'wall', 'structure-wall-with-window': 'window', 'structure-wall-with-large-window': 'largeWindow', 'structure-window': 'glass' } as const

/** «Cambialo con» (SC-59): gli altri pezzi che lì ci stanno. Un clic, e al suo posto c'è quello (CO-128). */
export function Swaps({ page }: { readonly page: WallPage }) {
  const { words } = useTexts(cards).wall
  if (!page.swaps.length) return null
  return (
    <>
      <h3 className="strong pl-1.5 text-[19px] leading-none">{words.swap}</h3>
      {page.swaps.map((swap) => <Swap key={swap.piece} page={page} swap={swap} />)}
    </>
  )
}

/** Il prezzo è quello del pezzo nuovo. Quanto torna di quello di adesso lo dice già la riga in fondo; qui si legge fermandoci il mouse. */
function Swap({ page: { edge, sides }, swap: { piece, price, back, can } }: { readonly page: WallPage; readonly swap: WallSwap }) {
  const { words } = useTexts(cards).wall, language = useLanguage(), { place, give } = useCommand()
  // lo stesso pezzo è un ingresso o un portone, secondo la stanza a cui dà (CO-127)
  const key = Object.hasOwn(NAMES, piece) ? NAMES[piece as keyof typeof NAMES] : sides.includes('sales') ? 'entrance' : 'loading', name = words[key]
  const cost = price === 0 ? words.free : format[language].money(price), refund = back > 0 ? words.refund({ back }) : null
  return (
    <TileButton
      ref={place} why={isWritten(can) ? sayReason(can, language) : null} title={refund ?? undefined} label={[name, cost, refund].filter(Boolean).join(', ')}
      onClick={() => give({ do: 'wall.put', piece, at: edge, cost: price, value: back })}
      className="col-span-3 grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2.75 rounded-[18px] p-1.75 pr-2.5 pb-2.25 text-left leading-[1.15]"
    >
      <Miniature model={piece} className="h-13.5" />
      <span><b className="strong block">{name}</b><span className="font-normal text-muted-foreground">{cost}</span></span>
    </TileButton>
  )
}

interface WallActionsProps {
  readonly of: Wall
  readonly page: WallPage
  readonly onRemove: () => void
  /** Si torna dalla domanda, aperta con la tastiera: si riparte da «Demolisci». */
  readonly takesFocus: boolean
}
/** Ciò che se ne può fare. Un pezzo che nella fase 1 non si tocca ha solo «Dipingi» (SC-54). */
export function WallActions({ of, page: { piece, edge, back, can }, onRemove, takesFocus }: WallActionsProps) {
  const { controls, company } = useShop(), { buttons, words } = useTexts(cards).wall, name = usePageName()
  const celeste = <span className="absolute inset-0 grid place-items-center" style={{ background: TINTS[13].color }}><Icon of={PaintRoller} size={34} /></span>
  return (
    <Bottom>
      <Actions
        all={[
          { name: buttons.paint, icon: PaintRoller, picture: celeste, plain: true, can: null, does: () => controls.paint([of], company.main, name) },
          move(piece, { name: buttons.move, can: can.move, does: () => controls.moveWall(piece, edge) }),
        ]}
      />
      {can.remove?.code !== 'impossible' && <Foot about={words.removing({ back })} icon={Hammer} can={can.remove} takesFocus={takesFocus} onClick={onRemove}>{buttons.remove}</Foot>}
    </Bottom>
  )
}

/** La domanda di «Demolisci»: quanto torna (CO-35). Finché si legge, nel negozio quel pezzo è rosso (SC-45). */
export function RemovalQuestion({ page: { piece, edge, back } }: { readonly page: WallPage }) {
  const { controls } = useShop(), { words } = useTexts(cards).wall, id = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    controls.previewRemoval(edge)
    return () => controls.previewRemoval(null)
  }, [controls, edge])
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="outline-none">
      <h3 id={id} className="sr-only">{words.question}</h3>
      <Returned model={piece} value={back} />
    </div>
  )
}

/** «Annulla» e «Demolisci» (SC-05). Se intanto non si può più, sotto si legge perché (SC-07). */
function Removal({ page: { edge, back, can }, onCancel }: { readonly page: WallPage; readonly onCancel: () => void }) {
  const { buttons } = useTexts(cards).wall, { cancel } = useTexts(parts).buttons, reason = useId()
  return (
    <div className="flex flex-col gap-3 pb-1.5">
      <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-2.5 *:grid">
        <Button size="large" onClick={onCancel} className="h-14.5 px-3">{cancel}</Button>
        <CommandButton main wide icon={Hammer} className="h-14.5 px-3" command={{ do: 'wall.remove', at: edge, value: back }} can={can.remove} whyIn={reason}>{buttons.remove}</CommandButton>
      </div>
      {can.remove && <p id={reason} className="px-1.5 text-right leading-tight text-balance text-muted-foreground"><Why>{can.remove}</Why></p>}
    </div>
  )
}
