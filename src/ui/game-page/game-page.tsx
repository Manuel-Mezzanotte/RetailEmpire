'use client'

import { LogOut } from 'lucide-react'
import { useEffect, type RefObject } from 'react'
import type { SavesState } from '@/save/client'
import type { Uuid } from '@/shared/saves'
import { entry, parts, saves as texts, sayNotice } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Back } from '../parts/back'
import { BareButton } from '../parts/button'
import { Choices } from '../parts/choice'
import { Problem } from '../parts/problem'
import { copyIn, realMoment } from './copies'
import { useErasing } from './erasing'
import type { Keeper } from './keeper'
import { useLeaving, type Leaving } from './leaving'
import { useOpening, type OpenedGame, type WhyShut } from './opening'
import { BeforeErasing, BeforeOpening, BeforeSaving } from './questions'
import type { Saves } from './saves'
import { useSavingHere } from './saving-here'
import { SlotActions, SlotCard, Slots, SLOTS, StateWord } from './slot-card'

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
  const { bar } = useShop(), { view, client, state, look } = saves, now = bar && { now: bar.minute, balance: bar.balance }
  const opening = useOpening(saves, onReady, onShut, { keeper, now }), saving = useSavingHere(saves, keeper), erasing = useErasing(saves, keeper), leaving = useLeaving(saves, keeper, onLeave)
  const { question } = opening, busy = opening.waiting || saving.waiting || erasing.waiting || leaving.waiting
  // una domanda alla volta: chiederne un'altra lascia perdere quella di prima
  const instead = (ask: () => void) => (): void => {
    for (const one of [opening, saving, erasing]) one.cancel()
    ask()
  }
  // intanto si può aver salvato da un altro computer: la copia che si perde va letta com'è adesso
  useEffect(() => look(), [look])
  return (
    <div className="flex h-full flex-col gap-3.5 low:gap-2.5">
      <SavingState {...state} />
      <Slots>
        {SLOTS.map((slot) => {
          const copy = copyIn(view, slot), loads = opening.slot === slot && !question, saves = saving.slot === slot && !saving.asks
          const asks = question?.slot === slot
            ? <BeforeOpening {...opening} view={view} question={question} />
            : erasing.slot === slot
              ? <BeforeErasing {...erasing} slot={slot} view={view} />
              : saving.slot === slot && saving.asks && <BeforeSaving {...saving} slot={slot} lost={copy} now={now} />
          return (
            <SlotCard key={slot} slot={slot} view={view} client={client} sending={state.word === 'waiting'} question={asks}>
              <SlotActions
                slot={slot} full={!!copy} why={copy && shut.get(copy.save)} problem={loads ? opening.problem : saves && saving.failed ? 'notKept' : null}
                opening={loads && opening.waiting} saving={saves && saving.waiting} busy={busy}
                onLoad={instead(() => opening.load(slot))} onSave={instead(() => saving.ask(slot))} onErase={instead(() => erasing.ask(slot))}
              />
            </SlotCard>
          )
        })}
      </Slots>
      <Leave {...leaving} busy={busy} failing={state.failing} />
    </div>
  )
}

/** A che punto è la copia più nuova, e quando il sito ha confermato l'ultima. */
function SavingState({ word, savedAt, failing }: SavesState) {
  const { page } = useTexts(texts), { words } = useTexts(entry).settings
  return (
    <header className="flex min-h-10.5 shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 pl-1 text-lg">
      <Back />
      <h2 className="strong text-[27px] leading-none">{words.game}</h2>
      <p role="status" className="ml-2.5"><StateWord word={word} /></p>
      {failing && <Failing />}
      {savedAt && <p className="ml-auto text-muted-foreground">{page.words.last(realMoment(savedAt))}</p>}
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
  return <div className="flex shrink-0 justify-end pb-1.5"><BareButton icon={LogOut} off={busy} doing={waiting ? buttons.saving : null} onClick={leave} className="h-12.5 gap-2.75 rounded-[15px] px-5.5 text-[19px]">{buttons.leave}</BareButton></div>
}
