'use client'

import { cn } from 'cn'
import { CloudCheck, CloudOff, CloudUpload } from 'lucide-react'
import { useEffect, type RefObject } from 'react'
import type { SavesState } from '@/save/client'
import type { Uuid } from '@/shared/saves'
import { parts, saves as texts, sayNotice } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Back } from '../parts/back'
import { BareButton } from '../parts/button'
import { Choices } from '../parts/choice'
import { Icon } from '../parts/icon'
import { Problem } from '../parts/problem'
import { copyIn, realMoment } from './copies'
import type { Keeper } from './keeper'
import { useLeaving, type Leaving } from './leaving'
import { useOpening, type OpenedGame, type WhyShut } from './opening'
import { BeforeOpening, BeforeSaving } from './questions'
import type { Saves } from './saves'
import { useSavingHere } from './saving-here'
import { SlotActions, SlotCard, Slots, SLOTS } from './slot-card'

interface GamePageProps {
  readonly saves: Saves
  /** Chi fa le copie di questa partita. Non c'è più quando la partita si è fermata. */
  readonly keeper: RefObject<Keeper | null>
  /** Le copie che il gioco non è riuscito ad aprire, e perché. */
  readonly shut: ReadonlyMap<Uuid, WhyShut>
  readonly onShut: (save: Uuid, why: WhyShut) => void
  /** Se ne è aperta un'altra, che prende il posto di questa. */
  readonly onReady: (opened: OpenedGame) => void
  /** Si torna al menu. */
  readonly onLeave: () => void
}

/** «Partita», nelle impostazioni (SC-151): a che punto sono le copie, i tre slot, e «Esci». */
export function GamePage({ saves, keeper, shut, onShut, onReady, onLeave }: GamePageProps) {
  const { bar } = useShop(), { view, client, state, look } = saves, { buttons } = useTexts(texts).page, now = bar && { now: bar.minute, balance: bar.balance }
  const opening = useOpening(saves, onReady, onShut, { keeper, now }), saving = useSavingHere(saves, keeper), leaving = useLeaving(saves, keeper, onLeave)
  const { question } = opening, busy = opening.waiting || saving.waiting || leaving.waiting
  // intanto si può aver salvato da un altro computer: la copia che si perde va letta com'è adesso
  useEffect(() => look(), [look])
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5 [--slot-picture:calc(var(--spacing-tablet-height)-440px)]">
      <SavingState {...state} />
      <Slots>
        {SLOTS.map((slot) => {
          const copy = copyIn(view, slot), loads = opening.slot === slot && !question, saves = saving.slot === slot && !saving.asks
          const asks = question?.slot === slot
            ? <BeforeOpening {...opening} view={view} question={question} />
            : saving.slot === slot && saving.asks && <BeforeSaving {...saving} slot={slot} lost={copy} now={now} />
          return (
            <SlotCard key={slot} slot={slot} copy={copy} client={client} sending={state.word === 'waiting'} question={asks}>
              <SlotActions
                full={!!copy} why={copy && shut.get(copy.save)} problem={loads ? opening.problem : saves && saving.failed ? 'notKept' : null}
                opening={loads && opening.waiting} busy={busy} tone="quiet"
                onLoad={() => {
                  saving.cancel()
                  opening.load(slot)
                }}
              >
                <BareButton
                  off={busy} doing={saves && saving.waiting ? buttons.saving : null}
                  onClick={() => {
                    opening.cancel()
                    saving.ask(slot)
                  }}
                >
                  {buttons.saveHere}
                </BareButton>
              </SlotActions>
            </SlotCard>
          )
        })}
      </Slots>
      <div className="mt-auto"><Leave {...leaving} busy={busy} failing={state.failing} /></div>
    </div>
  )
}

/** Le tre parole di PA-103, ognuna con la sua nuvola. */
const LOOKS = {
  saved: { icon: CloudCheck, tone: 'text-primary' },
  waiting: { icon: CloudUpload, tone: 'text-muted-foreground' },
  unsynced: { icon: CloudOff, tone: 'text-warning' },
} as const satisfies Record<SavesState['word'], unknown>

/** A che punto è la copia più nuova, e quando il sito ha confermato l'ultima. */
function SavingState({ word, savedAt, failing }: SavesState) {
  const { page, state } = useTexts(texts), { icon, tone } = LOOKS[word]
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Back />
      <p role="status" className={cn('flex items-center gap-2 text-xl font-semibold', tone)}><Icon of={icon} size={22} />{state.words[word]}</p>
      {savedAt && <p className="text-muted-foreground">{page.words.last(realMoment(savedAt))}</p>}
      {failing && <Failing />}
    </header>
  )
}
/** Le due righe dell'avviso di PA-104: la partita vive solo in questa pagina. */
export function Failing() {
  const { first, second } = sayNotice({ code: 'save.failing', about: null, data: {} }, useLanguage())
  return <Problem>{first}. {second}</Problem>
}

/** In fondo: «Esci» (PA-99) e, se il sito non conferma, «Riprova» o «Esci lo stesso» (PA-100). */
function Leave({ waiting, stuck, leave, anyway, busy, failing }: Leaving & { readonly busy: boolean; readonly failing: boolean }) {
  const { words, buttons } = useTexts(texts).page, { retry } = useTexts(parts).buttons
  if (stuck) return <Choices main={{ text: retry, onClick: leave }} other={{ text: buttons.leaveAnyway, onClick: anyway }} note={failing ? <Failing /> : <Problem>{words.stays}</Problem>} />
  return <div className="flex justify-end"><BareButton tone="quiet" off={busy} doing={waiting ? buttons.saving : null} onClick={leave}>{buttons.leave}</BareButton></div>
}
