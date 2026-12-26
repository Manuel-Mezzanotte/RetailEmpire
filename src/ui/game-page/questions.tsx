'use client'

// Le domande prima di perdere una partita: cominciandone una nuova, aprendone un'altra, salvando a mano.
import type { Room, ShownCopy, SlotsView } from '@/save/client'
import type { SlotNumber } from '@/shared/saves'
import { COPY_NAME, type SlotSummary } from '@/shared/slots'
import { parts, saves } from '@/text'
import { useTexts } from '../language'
import { Problem } from '../parts/problem'
import { TextField } from '../parts/text-field'
import { copyIn, factsOf } from './copies'
import type { OpeningCopy } from './opening'
import { Question, type Answer } from './question'
import type { SavingHere } from './saving-here'

type Manual = 2 | 3
interface Keeping {
  readonly view: SlotsView | null
  /** La partita dello slot 1, che lascia il posto a un'altra. */
  readonly there: ShownCopy
  readonly slots: readonly Manual[]
  readonly onAnswer: (room: Room) => void
  /** La risposta già data, mentre si aspetta il sito. */
  readonly given?: Room | null
}
/** Conservarla in uno di questi slot. Se è pieno si legge quale copia si perde, e sceglierlo vale già come conferma (PA-109). */
function useKeeping({ view, there, slots, onAnswer, given }: Keeping): readonly (Answer & { readonly free: boolean })[] {
  const { words, buttons } = useTexts(saves).room
  return slots.map((slot) => {
    const lost = copyIn(view, slot)
    return {
      text: buttons.keepIn({ slot }), lost: lost && words.lost(factsOf(lost)), free: !lost,
      doing: given?.keepIn?.slot === slot ? buttons.keeping : null,
      onClick: () => onAnswer({ saw: there.save, keepIn: { slot, saw: lost?.save ?? null } }),
    }
  })
}

/** Prima di «Nuova partita», se nello slot 1 ce n'è già una (SC-23). Invio la conserva nel primo slot libero: non fa mai perdere niente. */
export function BeforeNewGame({ view, there, onAnswer, onCancel }: Pick<Keeping, 'view' | 'there' | 'onAnswer'> & { readonly onCancel: () => void }) {
  const { words, buttons } = useTexts(saves).room, keeping = useKeeping({ view, there, slots: [2, 3], onAnswer }), free = keeping.findIndex((answer) => answer.free)
  return (
    <Question
      title={words.taken} about={words.game(factsOf(there))} onCancel={onCancel}
      answers={[...keeping.map((answer, i) => ({ ...answer, main: i === free })), { text: buttons.replace, onClick: () => onAnswer({ saw: there.save, keepIn: null }) }]}
    />
  )
}

/**
 * Prima di aprire una copia (SC-152): a quando si torna, e quale partita si perde. La si può conservare, mai al posto di quella che si apre
 * (PA-109). Tornando alla copia dello slot 1 no: quella che si perde è la stessa partita, andata avanti (PA-97).
 */
export function BeforeOpening({ view, question: { slot, coming, there, given }, problem, answer, cancel }: Pick<OpeningCopy, 'problem' | 'answer' | 'cancel'> & { readonly view: SlotsView | null; readonly question: NonNullable<OpeningCopy['question']> }) {
  const { words, buttons } = useTexts(saves).room, { opening } = useTexts(saves).load.buttons
  const keeping = useKeeping({ view, there, slots: slot === 1 ? [] : slot === 2 ? [3] : [2], onAnswer: answer, given })
  return (
    <Question
      title={words.back(coming.summary)} about={words.lost(factsOf(there))} onCancel={cancel}
      answers={[{ text: buttons.goBack(coming.summary), main: true, doing: given && !given.keepIn ? opening : null, onClick: () => answer({ saw: there.save, keepIn: null }) }, ...keeping]}
    >
      <OpeningProblem problem={problem} />
    </Question>
  )
}

interface BeforeSavingProps extends Pick<SavingHere, 'name' | 'waiting' | 'failed' | 'write' | 'save' | 'cancel'> {
  readonly slot: SlotNumber
  /** La copia di cui questa prende il posto; null se lo slot è vuoto. */
  readonly lost: ShownCopy | null
  /** A che punto è la partita: è il nome della copia, se non se ne scrive uno. */
  readonly now: Pick<SlotSummary, 'now'> | null
}
/** Prima di salvare in uno slot (SC-152): la copia che si perde (PA-93), e negli slot 2 e 3 il nome di quella nuova (PA-92). */
export function BeforeSaving({ slot, lost, now, name, waiting, failed, write, save, cancel }: BeforeSavingProps) {
  const { page: { words, buttons }, slots, room } = useTexts(saves)
  return (
    <Question
      title={words.saveIn({ slot })} about={lost && room.words.lost(factsOf(lost))} onCancel={cancel}
      answers={[{ text: buttons.save, main: true, doing: waiting ? buttons.saving : null, onClick: save }]}
    >
      {slot !== 1 && <TextField label={words.name} value={name} onChange={write} maxLength={COPY_NAME} placeholder={now ? slots.words.unnamed(now) : undefined} autoComplete="off" />}
      <OpeningProblem problem={failed ? 'notKept' : null} />
    </Question>
  )
}

/** Perché l'ultima volta non si è aperta, o non si è salvata. */
export function OpeningProblem({ problem }: Pick<OpeningCopy, 'problem'>) {
  const { noAnswer } = useTexts(parts).words, { room, load } = useTexts(saves)
  return problem && <Problem>{problem === 'silent' ? noAnswer : problem === 'notKept' ? room.refusals.notKept : load.refusals.gone}</Problem>
}
