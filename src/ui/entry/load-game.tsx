'use client'

import type { Uuid } from '@/shared/saves'
import { saves as texts } from '@/text'
import { copyIn } from '../game-page/copies'
import { PlayingElsewhere } from '../game-page/another-window'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { BeforeOpening } from '../game-page/questions'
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
  const { view, client } = saves, { slots: { words }, load } = useTexts(texts), opening = useOpening(saves, onReady, onShut), { question } = opening
  // Esc chiude una cosa alla volta: prima la domanda, poi la pagina (SC-165)
  useKeys('panel', ({ key }) => {
    if (key !== 'Escape') return false
    onLeave()
    return true
  })
  return (
    <WidePage onLeave={onLeave}>
      {/* con i nomi più lunghi e la domanda aperta può non starci tutto */}
      <div className="-mx-2 my-auto flex min-h-0 flex-col gap-[calc(16*var(--grow))] overflow-y-auto px-2 pb-1 [--slot-picture:calc(100vh-460px)]">
        <h1 className="text-[calc(30*var(--grow))] leading-tight font-semibold">{words.title}</h1>
        <Slots>
          {SLOTS.map((slot) => {
            const copy = copyIn(view, slot), mine = opening.slot === slot && !question
            return (
              <SlotCard key={slot} slot={slot} copy={copy} client={client} question={question?.slot === slot && <BeforeOpening {...opening} view={view} question={question} />}>
                <SlotActions
                  full={!!copy} why={copy && shut.get(copy.save)} problem={mine ? opening.problem : null}
                  opening={mine && opening.waiting} busy={opening.waiting} onLoad={() => opening.load(slot)}
                />
              </SlotCard>
            )
          })}
        </Slots>
      </div>
      <PlayingElsewhere {...opening} doing={load.buttons.opening} />
    </WidePage>
  )
}
