'use client'

import { cn } from 'cn'
import { Paintbrush, PaintBucket, PaintRoller, Pipette, Undo2 } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { Tint } from '@/shared/basics'
import { TINTS } from '@/shared/tints'
import { bars, entry, parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { BareButton } from '../parts/button'
import { Card } from '../parts/card'
import { enterPresses } from '../parts/choice'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { Photo } from '../parts/picture'
import { Swatch } from '../parts/swatch'
import { ActionTile, Tile, TileButton } from '../parts/tile'
import type { Painting } from './controls'
import { Cutout } from './miniature'
import { useShop } from './shop'

/** Le 24 tinte di «Dipingi» (CO-120), in tre righe da otto: neutre, chiare, forti (AS-26). */
const ALL: readonly Tint[] = Array.from({ length: 24 }, (_, tint) => tint)

/**
 * «Dipingi» (SC-51): prende il posto della scheda, e il negozio mostra subito com'è. Si sceglie il colore e si trascina; vale solo con
 * «Applica», perché non costa niente ma si vede in tutto il negozio (CO-112, CO-119).
 */
export function PaintPanel({ open: { part, whole, tint, dropper, spots } }: { readonly open: Painting }) {
  const { controls, company } = useShop(), { buttons, info, words } = useTexts(bars).paint, { cancel } = useTexts(parts).buttons, { colors } = useTexts(entry).newGame.words
  const bottom = useId(), how = useId(), names: Readonly<Record<number, string>> = { ...words.tints, ...colors }, isEmpty = spots.length === 0
  const apply = (): void => controls.applyPaint(middleOf(document.getElementById(bottom)))
  useKeys('panel', (event) => enterPresses(event, isEmpty ? undefined : { text: buttons.apply, onClick: apply }))
  return (
    <Card
      name={words.name}
      // come si usa lo dice la ⓘ: in vista sarebbe una lezione (SC-179)
      beside={<Info about={words.name}>{info.how}</Info>}
      onClose={() => controls.close()}
      bottom={(
        <div id={bottom} className="-mt-1 flex flex-col gap-3 pb-1 low:gap-1.75">
          {/* perché «Applica» è spento: qui è per chi legge ad alta voce */}
          <p id={how} hidden>{info.how}</p>
          <BareButton tone="main" size="large" icon={PaintRoller} off={isEmpty} reason={isEmpty ? how : undefined} onClick={apply} className="mb-1 h-13.5 text-[21px] low:h-12 low:min-h-0">{buttons.apply}</BareButton>
          <div className="grid grid-cols-2 gap-2.5">
            <BareButton icon={Undo2} off={false} pressed={tint === null} onClick={() => controls.brush({ tint: null, dropper: false })} className="px-2 low:min-h-9.5">{buttons.original}</BareButton>
            <BareButton off={isEmpty} onClick={() => controls.wipe()} className="px-2 low:min-h-9.5">{cancel}</BareButton>
          </div>
        </div>
      )}
    >
      <div className="card-tiles">
      {/* due domande, una accanto all'altra: che cosa si dipinge, e quanto per volta */}
      <div className="grid grid-cols-[1fr_10px_1fr] gap-2">
        <Pair label={words.part}>
          <ActionTile {...SMALL} picture={<Cutout model="structure-wall" />} chosen={part === 'walls'} onClick={() => controls.brush({ part: 'walls' })}>{buttons.walls}</ActionTile>
          <ActionTile {...SMALL} picture={<Photo of="floor" />} chosen={part === 'floor'} onClick={() => controls.brush({ part: 'floor' })}>{buttons.floor}</ActionTile>
        </Pair>
        <Pair label={words.what} className="col-start-3">
          <ActionTile {...SMALL} picture={<Icon of={Paintbrush} size={32} />} chosen={!whole} onClick={() => controls.brush({ whole: false })}>{buttons.piece}</ActionTile>
          <ActionTile {...SMALL} picture={<Icon of={PaintBucket} size={32} />} chosen={whole} onClick={() => controls.brush({ whole: true })}>{buttons.whole}</ActionTile>
        </Pair>
      </div>
      <Tile className="flex flex-col gap-3.25 px-3 pt-2.25 pb-3.25 low:gap-2 low:pt-1.75 low:pb-2.75">
        <div className="flex items-center gap-3">
          {/* un colore si legge anche, non si vede soltanto (AS-30, SC-190) */}
          <span aria-hidden className="swatch h-8.5 w-11 shrink-0 cursor-default" style={{ '--tint': tint === null ? 'transparent' : TINTS[tint].color } as React.CSSProperties}>{tint === null && <Icon of={Undo2} size={18} />}</span>
          <p className="mr-auto flex min-w-0 items-baseline gap-3 leading-tight"><b className="strong text-[21px] leading-tight">{tint === null ? words.original : names[tint]}</b><span className="text-muted-foreground">{words.free}</span></p>
          <TileButton chosen={dropper} onClick={() => controls.brush({ dropper: !dropper })} className="flex h-9 shrink-0 items-center gap-1.75 rounded-xl px-3 whitespace-nowrap [--thick:5px]"><Icon of={Pipette} size={18} /><span>{buttons.dropper}</span></TileButton>
        </div>
        <Tints label={words.all} all={ALL} names={names} chosen={tint} className="grid grid-cols-8 gap-x-2 gap-y-2.5" />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{words.company}</span>
          <Tints label={words.company} all={[company.main, company.second]} names={names} chosen={tint} className="grid grid-cols-[43px_43px] gap-2.25" />
        </div>
      </Tile>
      </div>
    </Card>
  )
}

const SMALL = { className: 'grid-rows-[52px_1fr] gap-1.5 p-1.5 pb-2.25 low:grid-rows-[44px_1fr] tracking-[-0.01em]' } as const

/** Due tessere fra cui se ne sceglie una. */
const Pair = ({ label, className, children }: { readonly label: string; readonly className?: string; readonly children: ReactNode }) =>
  <div role="group" aria-label={label} className={cn('grid grid-cols-2 gap-2', className)}>{children}</div>

interface TintsProps {
  readonly label: string
  readonly all: readonly Tint[]
  readonly names: Readonly<Record<number, string>>
  readonly chosen: Tint | null
  readonly className: string
}
function Tints({ label, all, names, chosen, className }: TintsProps) {
  const { controls } = useShop()
  return (
    <div role="group" aria-label={label} className={className}>
      {all.map((tint) => <Swatch key={tint} {...TINTS[tint]} name={names[tint]} chosen={tint === chosen} onClick={() => controls.brush({ tint, dropper: false })} className="h-9 low:h-7" />)}
    </div>
  )
}

/** Dove si legge un rifiuto: in cima ai pulsanti, qualunque cosa li abbia premuti. */
function middleOf(thing: HTMLElement | null): { x: number; y: number } {
  const { left, top, width } = thing?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0 }
  return { x: left + width / 2, y: top }
}
