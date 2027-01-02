'use client'

import { cn } from 'cn'
import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { FillBar } from './fill-bar'
import { Icon } from './icon'
import { Picture } from './picture'
import { TileButton, type TileButtonProps } from './tile'

/** Archivo Condensed quando il nome non ci sta: i puntini solo se non basta (STILE-E.md). */
const LONG = 14
/** Un nome su una riga sola: «Latte senza lattosio» si scrive più stretto, non più piccolo. */
export const ShortName = ({ children, most = LONG, className }: { readonly children: string; readonly most?: number; readonly className?: string }) => (
  <b title={children} className={cn('strong block truncate', children.length > most && 'font-condensed', className)}>{children}</b>
)

interface ModuleTileProps extends Pick<TileButtonProps, 'onClick' | 'chosen' | 'why' | 'label' | 'className'> {
  /** La miniatura del prodotto: `<Cutout model={…} />`. */
  readonly picture: ReactNode
  readonly name: string
  readonly units: number
  readonly holds: number
  /** «60 su 125», già scritto nella lingua del gioco. */
  readonly amount: ReactNode
  /** Il nome e quanto ce n'è su una riga sola non ci stanno: allora il nome ha la sua, e il resto va accanto alla barra (SC-183). */
  readonly long?: boolean
  /** «Solo questo»: il modulo aspetta quel prodotto anche quando è vuoto. */
  readonly only?: string
}

/** Un modulo di uno scaffale del retro, o un ripiano pieno: il prodotto, quanto ce n'è, la barra. Vuoto è un `EmptySpot` alto uguale. */
export function ModuleTile({ picture, name, units, holds, amount, long = false, only, className, ...button }: ModuleTileProps) {
  return (
    <TileButton {...button} className={cn('grid h-22 grid-cols-[62px_minmax(0,1fr)] items-center gap-2.75 rounded-[15px] p-1.75 text-base leading-[1.15] [--thick:5px] low:h-20 low:grid-cols-[50px_minmax(0,1fr)] low:gap-2', className)}>
      <Picture tone={button.chosen ? 'white' : 'plain'} className="h-full">{picture}</Picture>
      <span className="@container block min-w-0 pr-1">
        <span className="flex items-baseline justify-between gap-1.5 whitespace-nowrap"><ShortName className="min-w-0 text-lg leading-[1.15] @max-[140px]:font-condensed">{name}</ShortName>{!long && <span>{amount}</span>}</span>
        {long
          ? <span className="mt-1 flex items-center gap-2 whitespace-nowrap"><FillBar value={units} of={holds} className="min-w-8 flex-1" /><span>{amount}</span></span>
          : <FillBar value={units} of={holds} className="mt-2.25" />}
        {only && <span className="mt-1.5 flex items-center gap-1.25 leading-none font-normal text-muted-foreground"><Icon of={Lock} size={15} />{only}</span>}
      </span>
    </TileButton>
  )
}

interface ProductTileProps extends Pick<TileButtonProps, 'onClick' | 'chosen' | 'why' | 'label' | 'className'> {
  readonly picture: ReactNode
  readonly name: string
  /** «fino a 20», «ne hai già 30». */
  readonly note?: ReactNode
}

/** Un prodotto fra cui scegliere, in «Che cosa ci metti?»: l'immagine, il nome, quanti ce ne stanno. */
export function ProductTile({ picture, name, note, className, ...button }: ProductTileProps) {
  return (
    <TileButton {...button} className={cn('px-1.75 pt-1.75 pb-2.75 text-center text-base leading-[1.15]', className)}>
      <Picture tone={button.chosen ? 'white' : 'plain'} className="mb-1.75 h-19">{picture}</Picture>
      <span className="-mx-1.25 block">
        <ShortName className={name.length > 18 ? 'tracking-[-0.02em]' : ''}>{name}</ShortName>
        {note && <span className="block font-normal whitespace-nowrap text-muted-foreground">{note}</span>}
      </span>
    </TileButton>
  )
}
