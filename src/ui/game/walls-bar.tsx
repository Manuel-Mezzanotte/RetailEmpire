'use client'

import { cn } from 'cn'
import { TriangleAlert } from 'lucide-react'
import { nameOf } from '@/catalog'
import type { BuildPage, WallItem } from '@/shared/pages/build'
import { bars, format, parts } from '@/text'
import { useLanguage, useTexts } from '../language'
import { BarButton } from '../parts/bar'
import { BottomBar } from '../parts/bottom-bar'
import { leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import type { Now, Open } from './controls'
import { Miniature } from './miniature'
import { SHORT } from './placing-bar'
import { usePage, useShop } from './shop'

type WallInHand = Extract<Open, { is: 'walls' | 'movingWall' }>
export const isWallInHand = (open: Open): open is WallInHand => open.is === 'walls' || open.is === 'movingWall'

/**
 * La barra dei muri (SC-44, decisione 68): i pezzi con la figurina e il prezzo, se ne sceglie uno e si clicca sul muro, uno per clic. Si
 * cambia pezzo da qui, senza riaprire il tablet. Spostandone uno i pezzi non ci sono: è quello, ed è gratis.
 */
export function WallsBar({ open, grid }: { readonly open: WallInHand; readonly grid: Now['grid'] }) {
  const { controls } = useShop(), language = useLanguage(), { grid: gridKey } = useTexts(bars).placing.buttons, { free } = useTexts(bars).placing.words
  const { done } = useTexts(bars).walls.buttons, { cancel } = useTexts(parts).buttons
  return (
    <BottomBar>
      {open.is === 'walls' ? <><Pieces chosen={open.piece} /><Sums open={open} /></> : (
        <p className="flex gap-6 pr-3 pl-2 font-semibold"><span>{nameOf(open.piece)[language]}</span><span>{free}</span></p>
      )}
      <div className="flex shrink-0 flex-col whitespace-nowrap">
        <BarButton byKey="G" on={grid} onClick={() => controls.toggleGrid()}>{gridKey}</BarButton>
        <BarButton byKey="Esc" onClick={() => controls.close()}>{open.is === 'walls' ? done : cancel}</BarButton>
      </div>
    </BottomBar>
  )
}

/** Il posto per cinque c'è anche prima che arrivino: la barra non si allarga sotto il mouse. */
function Pieces({ chosen }: { readonly chosen: string }) {
  const { label } = useTexts(bars).walls.words, page = usePage<BuildPage>(useShop(), { page: 'build' })
  return <ul aria-label={label} className="flex min-w-84 shrink-0 gap-1">{page?.walls.map((item) => <li key={item.piece}><Piece item={item} isChosen={item.piece === chosen} /></li>)}</ul>
}

/** Un pezzo si prende in mano anche con pochi soldi (SO-14): il prezzo lo dice già, in rosso, e perché non si può lo dice la sagoma. */
function Piece({ item: { piece, price, can }, isChosen }: { readonly item: WallItem; readonly isChosen: boolean }) {
  const { controls } = useShop(), language = useLanguage(), { free } = useTexts(bars).placing.words, cost = price === 0 ? free : format[language].money(price)
  return (
    <button
      type="button" aria-pressed={isChosen} aria-label={`${nameOf(piece)[language]}, ${cost}`}
      className="flex w-16 cursor-pointer select-none flex-col items-center rounded-xl px-1 pt-1 transition-colors hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-foreground"
      onClick={(event) => {
        leaveAfterClick(event)
        controls.buildWall(piece, price)
      }}
    >
      <Miniature model={piece} className="size-12 rounded-lg" />
      <span className={cn('text-sm leading-5 font-semibold whitespace-nowrap', can.buy && !isChosen && 'text-bar-urgent')}>{cost}</span>
    </button>
  )
}

/** Che pezzo si ha in mano e quanto costa, che cosa coprirebbe, quanti se ne sono messi. Larga sempre uguale: i pezzi e i tasti restano dove sono. */
function Sums({ open: { piece, price, quote, covers, placed, spent } }: { readonly open: Extract<Open, { is: 'walls' }> }) {
  const language = useLanguage(), { money } = format[language], texts = useTexts(bars), { words } = texts.walls, placing = texts.placing.words
  // sul muro il saldo lo dice la sagoma, che conta anche ciò che torna (CO-128)
  const after = covers ? covers.after : quote?.after, cost = quote?.price ?? price
  return (
    <div className="w-108 pr-2 pl-3 text-sm">
      <p className="flex items-baseline justify-between gap-4 text-base font-semibold">
        <span>{nameOf(piece)[language]}</span>
        <span className="shrink-0">{cost === 0 ? placing.free : after === null || after === undefined ? money(cost) : placing.price({ price: cost, after })}</span>
      </p>
      <p className="min-h-5">
        {covers?.replaces ? words.instead(covers.replaces) : quote?.short && <span className="flex items-center gap-1.5 text-bar-warning"><Icon of={TriangleAlert} size={16} />{placing[SHORT[quote.short]]}</span>}
      </p>
      <p className="min-h-5">{placed > 0 && words.placed({ placed, spent })}</p>
    </div>
  )
}
