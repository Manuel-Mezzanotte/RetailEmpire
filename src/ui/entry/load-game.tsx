'use client'

import type { Uuid } from '@/shared/saves'
import { saves as texts } from '@/text'
import { copyIn } from '../game-page/copies'
import { PlayingElsewhere } from '../game-page/another-window'
import { useErasing } from '../game-page/erasing'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { BeforeErasing, BeforeOpening } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { SlotActions, SlotCard, Slots, SLOTS } from '../game-page/slot-card'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { WidePage } from './wide-page'

interface LoadGameProps {
  readonly saves: Saves
  /** Le copie che il gioco non è riuscito ad aprire, e perché. */
  readonly shut: ReadonlyMap<Uuid, WhyShut>
  readonly onReady: (opened: OpenedGame) => void
  readonly onShut: (save: Uuid, why: WhyShut) => void
  readonly onLeave: () => void
}

/** «Carica partita», dal menu (PA-16, SC-24): i tre slot, anche quelli vuoti. Con «Carica» lo slot diventa la domanda, se si perde qualcosa (SC-152). */
export function LoadGamePage({ saves, shut, onReady, onShut, onLeave }: LoadGameProps) {
  const { view, client } = saves, { slots: { words }, load } = useTexts(texts), opening = useOpening(saves, onReady, onShut), erasing = useErasing(saves), { question } = opening
  // Esc chiude una cosa alla volta: prima la domanda, poi la pagina (SC-165)
  useKeys('panel', ({ key }) => {
    if (key !== 'Escape') return false
    onLeave()
    return true
  })
  return (
    <WidePage onLeave={onLeave}>
      <div className="flex min-h-0 flex-1 flex-col gap-4.5">
        <h1 className="text-[calc(30*var(--grow))] leading-tight font-semibold">{words.title}</h1>
        <Slots>
          {SLOTS.map((slot) => {
            const copy = copyIn(view, slot), mine = opening.slot === slot && !question
            const asks = question?.slot === slot
              ? <BeforeOpening {...opening} view={view} question={question} />
              : erasing.slot === slot && <BeforeErasing {...erasing} slot={slot} view={view} />
            return (
              <SlotCard key={slot} slot={slot} view={view} client={client} tellSaved question={asks}>
                {copy && (
                  <SlotActions
                    slot={slot} full why={shut.get(copy.save)} problem={mine ? opening.problem : null} tone={view?.last === slot ? 'main' : 'quiet'}
                    opening={mine && opening.waiting} busy={opening.waiting || erasing.waiting}
                    onLoad={() => {
                      erasing.cancel()
                      opening.load(slot)
                    }}
                    onErase={() => {
                      opening.cancel()
                      erasing.ask(slot)
                    }}
                  />
                )}
              </SlotCard>
            )
          })}
        </Slots>
      </div>
      <PlayingElsewhere {...opening} doing={load.buttons.opening} />
    </WidePage>
  )
}
