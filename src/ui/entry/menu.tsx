'use client'

import { useState } from 'react'
import type { ShownCopy } from '@/save/client'
import type { Player } from '@/shared/account'
import type { Uuid } from '@/shared/saves'
import { entry, parts, saves as texts } from '@/text'
import { copyIn } from '../game-page/copies'
import { PlayingElsewhere } from '../game-page/another-window'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { Question } from '../game-page/question'
import { BeforeOpening, OpeningProblem } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Problem } from '../parts/problem'
import { useSite } from '../site'
import { signOut } from './requests'

interface MenuProps {
  readonly player: Player
  /** Null finché non si sa che cosa c'è negli slot. */
  readonly saves: Saves | null
  /** Le copie che il gioco non è riuscito ad aprire, e perché. */
  readonly shut: ReadonlyMap<Uuid, WhyShut>
  readonly onReady: (opened: OpenedGame) => void
  readonly onShut: (save: Uuid, why: WhyShut) => void
  readonly onNewGame: () => void
  readonly onLoad: () => void
  readonly onLeave: () => void
}

/** Il menu (SC-21, PA-14). Una voce compare quando arriva ciò che apre (SC-15). */
export function Menu({ saves, ...rest }: MenuProps) {
  return saves ? <Entries saves={saves} {...rest} /> : <Looking />
}

/** Di solito dura un attimo, e allora non si scrive niente. */
function Looking() {
  const { looking } = useTexts(texts).menu.buttons
  return <p role="status" className="text-lg transition-opacity delay-300 duration-200 starting:opacity-0">{looking}</p>
}

function Entries({ player, saves, shut, onReady, onShut, onNewGame, onLoad, onLeave }: MenuProps & { readonly saves: Saves }) {
  const { newGame } = useTexts(entry).menu.buttons, { signOut: out, signingOut } = useTexts(entry).account.buttons, { noAnswer } = useTexts(parts).words
  const { menu, load } = useTexts(texts), { view } = saves, opening = useOpening(saves, onReady, onShut), leaving = useSite()
  const [asksOut, setAsksOut] = useState(false), waiting = view?.waiting ?? []
  const slot = view?.last ?? null, last = slot && copyIn(view, slot), why = last && shut.get(last.save), ready = !!last && !why
  const elsewhere = <PlayingElsewhere {...opening} doing={load.buttons.opening} />
  if (opening.question) return <><BeforeOpening {...opening} view={view} question={opening.question} />{elsewhere}</>

  // se in un'altra scheda è entrato un altro, qui si trova il suo menu
  const leave = (): void => leaving.ask(signOut(player), (answer) => (answer === 'out' ? onLeave() : location.reload()))
  if (asksOut && waiting.length) return <BeforeSigningOut waiting={waiting} doing={leaving.waiting ? signingOut : null} silent={leaving.silent} onOut={leave} onCancel={() => setAsksOut(false)} />
  return (
    <nav className="flex flex-col gap-2">
      {view
        ? (
          <div className="mb-2 flex flex-col gap-1">
            <OpeningProblem problem={opening.problem} />
            <Button
              size="large" tone={ready ? 'main' : 'quiet'} className="w-full" doing={opening.waiting ? load.buttons.opening : null}
              why={why ? load.refusals[why] : last ? null : menu.refusals.none} onClick={() => { if (slot) opening.load(slot) }}
            >
              {menu.buttons.continue}
            </Button>
            {/* che cosa si riapre (SC-21) */}
            {last && <p className="text-sm text-muted-foreground">{menu.words.last(last.summary)}</p>}
          </div>
        )
        : <Unknown {...saves} />}
      <Button size="large" tone={ready ? 'quiet' : 'main'} onClick={onNewGame} className="w-full">{newGame}</Button>
      {/* senza nemmeno una partita non c'è niente da caricare */}
      {view?.slots.some((copy) => copy) && <Button size="large" tone="quiet" onClick={onLoad} className="w-full">{menu.buttons.load}</Button>}
      {leaving.silent && <Problem>{noAnswer}</Problem>}
      <Button tone="quiet" doing={leaving.waiting ? signingOut : null} onClick={waiting.length ? () => setAsksOut(true) : leave} className="w-full">{out}</Button>
      {elsewhere}
    </nav>
  )
}

interface BeforeSigningOutProps {
  /** Le copie che il sito non ha ancora: almeno una. */
  readonly waiting: readonly ShownCopy[]
  readonly doing: string | null
  readonly silent: boolean
  readonly onOut: () => void
  readonly onCancel: () => void
}
/** Uscendo dall'account con una copia ancora da mandare: resta qui, e parte quando rientra lo stesso account (PA-121). */
function BeforeSigningOut({ waiting, doing, silent, onOut, onCancel }: BeforeSigningOutProps) {
  const { late: { words }, page } = useTexts(texts), { noAnswer } = useTexts(parts).words, [one, ...others] = waiting
  return (
    <Question
      title={others.length ? words.missingAll({ copies: waiting.length }) : words.missing(one.summary)} about={others.length ? words.stayAll : words.stays}
      answers={[{ text: page.buttons.leaveAnyway, main: true, doing, onClick: onOut }]} onCancel={onCancel}
    >
      {silent && <Problem>{noAnswer}</Problem>}
    </Question>
  )
}

/** Il sito non dice che cosa c'è negli slot. Appena lo dice, il menu è quello di sempre. */
function Unknown({ client }: Saves) {
  const site = useSite(), { words, buttons } = useTexts(parts), { looking } = useTexts(texts).menu.buttons
  return (
    <div className="mb-2 flex flex-col items-start gap-3">
      <Problem>{words.noAnswer}</Problem>
      <Button tone="quiet" doing={site.waiting ? looking : null} onClick={() => site.ask((stop) => client.look(stop), () => {})}>{buttons.retry}</Button>
    </div>
  )
}
