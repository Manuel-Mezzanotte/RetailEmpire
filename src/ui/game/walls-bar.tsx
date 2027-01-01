'use client'

import { cn } from 'cn'
import { TriangleAlert } from 'lucide-react'
import { nameOf } from '@/catalog'
import type { BuildPage, WallItem } from '@/shared/pages/build'
import { bars, format, parts } from '@/text'
import { useLanguage, useTexts } from '../language'
import { BarButton } from '../parts/bar'
import { BottomBar } from '../parts/bottom-bar'
import { Icon } from '../parts/icon'
import { Tile, TileButton } from '../parts/tile'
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
        <Tile className="flex items-center gap-3.5 p-1.5 pr-5">
          <Miniature model={open.piece} className="h-16 w-20" />
          <p className="leading-[1.25]"><b className="strong block text-[19px]">{nameOf(open.piece)[language]}</b><span className="text-muted-foreground">{free}</span></p>
        </Tile>
      )}
      <div className="flex shrink-0 flex-col justify-center gap-2 whitespace-nowrap">
        <BarButton byKey="G" on={grid} onClick={() => controls.toggleGrid()}>{gridKey}</BarButton>
        <BarButton byKey="Esc" onClick={() => controls.close()}>{open.is === 'walls' ? done : cancel}</BarButton>
      </div>
    </BottomBar>
  )
}

/** Il posto per cinque c'è anche prima che arrivino: la barra non si allarga sotto il mouse. */
function Pieces({ chosen }: { readonly chosen: string }) {
  const { label } = useTexts(bars).walls.words, page = usePage<BuildPage>(useShop(), { page: 'build' })
  return <ul aria-label={label} className="flex min-w-103 shrink-0 gap-2">{page?.walls.map((item) => <li key={item.piece}><Piece item={item} isChosen={item.piece === chosen} /></li>)}</ul>
}

/** Un pezzo si prende in mano anche con pochi soldi (SO-14): il prezzo lo dice già, in rosso, e perché non si può lo dice la sagoma. */
function Piece({ item: { piece, price, can }, isChosen }: { readonly item: WallItem; readonly isChosen: boolean }) {
  const { controls } = useShop(), language = useLanguage(), { free } = useTexts(bars).placing.words, cost = price === 0 ? free : format[language].money(price)
  return (
    <TileButton
      chosen={isChosen} label={`${nameOf(piece)[language]}, ${cost}`} onClick={() => controls.buildWall(piece, price)}
      className="grid h-full w-19 content-center justify-items-center gap-0.5 rounded-[14px] p-1 pb-1.5 [--thick:5px]"
    >
      <Miniature model={piece} className="h-12 w-full" />
      <span className={cn('leading-5 whitespace-nowrap', can.buy && !isChosen && 'text-urgent')}>{cost}</span>
    </TileButton>
  )
}

/** Quante lettere stanno sulla riga di ciò che si copre, scritte normali e scritte strette: oltre, invece dei nomi si legge quanti pezzi sono. */
const ONE_LINE = 58, CONDENSED = 72
/** Che pezzo si ha in mano e quanto costa, che cosa coprirebbe, quanti se ne sono messi. Larga sempre uguale: i pezzi e i tasti restano dove sono. */
function Sums({ open: { piece, price, quote, covers, placed, spent } }: { readonly open: Extract<Open, { is: 'walls' }> }) {
  const language = useLanguage(), { money } = format[language], texts = useTexts(bars), { words } = texts.walls, placing = texts.placing.words
  // sul muro il saldo lo dice la sagoma, che conta anche ciò che torna (CO-128)
  const { pieces = [], back = 0 } = covers?.replaces ?? {}, named = pieces.length > 0 && words.instead({ pieces, back }), instead = named && named.length > CONDENSED ? words.insteadMany({ count: pieces.length, back }) : named
  const after = covers ? covers.after : quote?.after, cost = quote?.price ?? price
  return (
    <Tile className="flex w-112 flex-col justify-center px-3.5 pt-1 pb-1.5 leading-tight">
      <p className="flex items-baseline justify-between gap-x-4 narrow:flex-col">
        <b className="strong">{nameOf(piece)[language]}</b>
        <span className="shrink-0 font-semibold">{cost === 0 ? placing.free : after === null || after === undefined ? money(cost) : placing.price({ price: cost, after })}</span>
      </p>
      <p className="min-h-5 text-muted-foreground">
        {instead ? <span className={cn('whitespace-nowrap', instead.length > ONE_LINE && 'font-condensed')}>{instead}</span> : quote?.short && <span className="flex items-center gap-1.5 font-semibold text-warning"><Icon of={TriangleAlert} size={18} />{placing[SHORT[quote.short]]}</span>}
      </p>
      <p className="min-h-5 text-muted-foreground">{placed > 0 && words.placed({ placed, spent })}</p>
    </Tile>
  )
}
