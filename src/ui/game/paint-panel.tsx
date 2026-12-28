'use client'

import { cn } from 'cn'
import { Pipette } from 'lucide-react'
import { useId } from 'react'
import type { Tint } from '@/shared/basics'
import { TINTS } from '@/shared/tints'
import { bars, entry, parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { BareButton, leaveAfterClick } from '../parts/button'
import { Card } from '../parts/card'
import { enterPresses } from '../parts/choice'
import { Info } from '../parts/info'
import { Segments } from '../parts/segments'
import type { Painting } from './controls'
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
      onClose={() => controls.close()}
      bottom={(
        <div id={bottom} className="grid grid-cols-2 gap-2">
          {/* perché «Applica» è spento lo dice la ⓘ: in vista sarebbe una lezione (SC-179). Qui è per chi legge ad alta voce */}
          <p id={how} hidden>{info.how}</p>
          <BareButton tone="final" off={isEmpty} reason={isEmpty ? how : undefined} onClick={apply} className="col-span-2">{buttons.apply}</BareButton>
          <BareButton tone="quiet" off={false} pressed={tint === null} onClick={() => controls.brush({ tint: null, dropper: false })} className="px-2">{buttons.original}</BareButton>
          <BareButton tone="quiet" off={isEmpty} onClick={() => controls.wipe()}>{cancel}</BareButton>
        </div>
      )}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Segments label={words.what} chosen={whole ? 'whole' : 'piece'} onChoose={(id) => controls.brush({ whole: id === 'whole' })} all={[{ id: 'piece', name: buttons.piece }, { id: 'whole', name: buttons.whole }]} />
          <Info about={words.name}>{info.how}</Info>
        </div>
        <Segments label={words.part} chosen={part} onChoose={(id) => controls.brush({ part: id })} all={[{ id: 'walls', name: buttons.walls }, { id: 'floor', name: buttons.floor }]} />
        {/* un colore si legge anche, non si vede soltanto (AS-30, SC-190) */}
        <p className="mt-1 flex items-center justify-between gap-2">
          <b className="font-semibold">{tint === null ? words.original : names[tint]}</b>
          <BareButton size="small" tone="quiet" icon={Pipette} off={false} pressed={dropper} onClick={() => controls.brush({ dropper: !dropper })}>{buttons.dropper}</BareButton>
        </p>
        <Tints label={words.all} all={ALL} names={names} chosen={tint} />
        <div className="flex items-center justify-between gap-2">
          <span>{words.company}</span>
          <Tints label={words.company} all={[company.main, company.second]} names={names} chosen={tint} />
        </div>
      </div>
    </Card>
  )
}

function Tints({ label, all, names, chosen }: { readonly label: string; readonly all: readonly Tint[]; readonly names: Readonly<Record<number, string>>; readonly chosen: Tint | null }) {
  const { controls } = useShop()
  return (
    <div role="group" aria-label={label} className={cn('grid gap-0.5', all.length > 2 ? '-mx-1 grid-cols-8' : 'w-17 grid-cols-2')}>
      {all.map((tint) => (
        <button
          key={tint} type="button" title={names[tint]} aria-label={names[tint]} aria-pressed={tint === chosen}
          // quello scelto ha un bordo doppio: si distingue anche fra due tinte quasi uguali
          className="h-8 cursor-pointer rounded-md border border-foreground/25 transition-transform hover:scale-110 aria-pressed:border-2 aria-pressed:border-card aria-pressed:outline-2 aria-pressed:outline-foreground motion-reduce:transition-none"
          style={{ background: TINTS[tint].color }}
          onClick={(event) => {
            leaveAfterClick(event)
            controls.brush({ tint, dropper: false })
          }}
        />
      ))}
    </div>
  )
}

/** Dove si legge un rifiuto: in cima ai pulsanti, qualunque cosa li abbia premuti. */
function middleOf(thing: HTMLElement | null): { x: number; y: number } {
  const { left, top, width } = thing?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0 }
  return { x: left + width / 2, y: top }
}
