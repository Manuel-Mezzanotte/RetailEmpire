'use client'

import type { Room, ShownCopy, SlotsView } from '@/save/client'
import { parts, saves } from '@/text'
import { useTexts } from '../language'
import { Problem } from '../parts/problem'
import { copyIn, factsOf } from './copies'
import type { OpeningCopy } from './opening'
import { Question, type Answer } from './question'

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

/** Prima di aprire la copia dello slot 2 o 3 (SC-152): a quando si torna, e quale partita si perde. Non si può conservare al posto di quella che si apre (PA-109). */
export function BeforeOpening({ view, question: { slot, coming, there, given }, problem, answer, cancel }: Pick<OpeningCopy, 'problem' | 'answer' | 'cancel'> & { readonly view: SlotsView | null; readonly question: NonNullable<OpeningCopy['question']> }) {
  const { words, buttons } = useTexts(saves).room, { opening } = useTexts(saves).load.buttons
  const keeping = useKeeping({ view, there, slots: slot === 2 ? [3] : [2], onAnswer: answer, given })
  return (
    <Question
      title={words.back(coming.summary)} about={words.lost(factsOf(there))} onCancel={cancel}
      answers={[{ text: buttons.goBack(coming.summary), main: true, doing: given && !given.keepIn ? opening : null, onClick: () => answer({ saw: there.save, keepIn: null }) }, ...keeping]}
    >
      <OpeningProblem problem={problem} />
    </Question>
  )
}

/** Perché l'ultima volta non si è aperta. */
export function OpeningProblem({ problem }: Pick<OpeningCopy, 'problem'>) {
  const { noAnswer } = useTexts(parts).words, { room, load } = useTexts(saves)
  return problem && <Problem>{problem === 'silent' ? noAnswer : problem === 'notKept' ? room.refusals.notKept : load.refusals.gone}</Problem>
}
