'use client'

// Un account gioca in una finestra alla volta (PA-105). Qui c'è ciò che legge chi ne apre una seconda (PA-106), e chi era nella prima (PA-107).
import { useEffect, useState, type RefObject } from 'react'
import type { SavesClient } from '@/save/client'
import { parts, saves as texts } from '@/text'
import { useTexts } from '../language'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { useSite } from '../site'
import { copyIn, realMoment } from './copies'
import type { Keeper } from './keeper'
import type { OpenedGame, OpeningCopy, WhyShut } from './opening'
import { OpeningProblem } from './questions'
import type { Saves } from './saves'
import { WhereToKeep } from './two-copies'

interface PlayingElsewhereProps extends Pick<OpeningCopy, 'elsewhere' | 'waiting' | 'problem' | 'take' | 'cancel'> {
  /** Che cosa si legge sul pulsante mentre si aspetta. */
  readonly doing: string
}
/** «La partita è aperta in un'altra finestra»: finché non si sceglie non è cambiato niente, né qui né di là. */
export function PlayingElsewhere({ elsewhere, waiting, problem, take, cancel, doing }: PlayingElsewhereProps) {
  const { window: { words, buttons }, page } = useTexts(texts), { cancel: back } = useTexts(parts).buttons
  if (!elsewhere) return null
  const at = elsewhere.savedAt === null ? null : realMoment(elsewhere.savedAt), today = realMoment(new Date().toISOString())
  const isToday = at?.year === today.year && at.month === today.month && at.day === today.day
  return (
    <FullScreenNotice title={words.elsewhere} main={{ text: buttons.here, doing: waiting ? doing : null, onClick: take }} other={{ text: back, onClick: cancel }}>
      {at && <p>{isToday ? words.savedAt(at) : page.words.last(at)}</p>}
      <OpeningProblem problem={problem} />
    </FullScreenNotice>
  )
}

interface MovedAwayProps {
  readonly saves: Saves & { readonly client: Pick<SavesClient, 'resume' | 'leave'> }
  readonly play: number
  readonly keeper: RefObject<Keeper | null>
  readonly onReady: (opened: OpenedGame) => void
  readonly onShut: (save: string, why: WhyShut) => void
  /** Si torna al menu: la partita è conservata, oppure sul sito non c'è più niente da riprendere. */
  readonly onLeave: () => void
}
/**
 * «La partita continua in un'altra finestra»: qui è ferma, e la sua ultima copia è al sicuro in questo browser finché chi gioca non sceglie.
 * Invio non fa mai perdere niente: il principale è «Conserva questa copia».
 */
export function MovedAway({ saves, play, keeper, onReady, onShut, onLeave }: MovedAwayProps) {
  const { window: { words, buttons }, apart, room, load } = useTexts(texts), { view, client, look } = saves, resuming = useSite(), keeping = useSite(), [asksWhere, setAsksWhere] = useState(false)
  // dove la si può conservare va letto com'è adesso: di là si può aver salvato
  useEffect(() => look(), [look])
  const lost = { 2: copyIn(view, 2), 3: copyIn(view, 3) }, free = view && ([2, 3] as const).find((slot) => !lost[slot]), waiting = resuming.waiting || keeping.waiting

  function resume(): void {
    if (waiting) return
    resuming.ask((stop) => client.resume(play, stop), (opening) => {
      if (opening.is === 'ready' && opening.saved) onReady({ play: opening.play, game: { saved: opening.saved }, from: opening.save, first: false })
      else if (opening.is === 'broken') onShut(copyIn(view, 1)?.save ?? '', 'convert')
      else onLeave()
    })
  }
  function keepIn(slot: 2 | 3): void {
    if (waiting) return
    keeping.ask(async () => {
      if (!keeper.current) throw new Error('nessuno fa le copie di questa partita')
      return keeper.current.keep({ slot, name: null, saw: lost[slot]?.save ?? null, moves: true })
    }, (kept) => {
      if (kept === 'kept') return onLeave()
      // intanto in quello slot è arrivato altro: si riguarda, e si sceglie di nuovo
      setAsksWhere(false)
      look()
    })
  }

  if (asksWhere) return <WhereToKeep lost={lost} waiting={keeping.waiting} silent={keeping.silent} onKeep={keepIn} onCancel={() => setAsksWhere(false)} />
  return (
    <FullScreenNotice
      title={words.moved} other={{ text: buttons.resume, doing: resuming.waiting ? load.buttons.opening : null, onClick: resume }}
      main={{ text: apart.buttons.keep, doing: keeping.waiting ? room.buttons.keeping : null, onClick: () => (free ? keepIn(free) : setAsksWhere(true)) }}
    >
      {keeping.silent ? <Problem>{room.refusals.notKept}</Problem> : resuming.silent && <OpeningProblem problem="silent" />}
      <p>{words.choose}</p>
    </FullScreenNotice>
  )
}
