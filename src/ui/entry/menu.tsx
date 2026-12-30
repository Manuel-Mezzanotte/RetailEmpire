'use client'

import { cn } from 'cn'
import { FolderOpen, LogOut, Plus, User, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import type { ShownCopy } from '@/save/client'
import type { Player } from '@/shared/account'
import type { SlotNumber, Uuid } from '@/shared/saves'
import { entry, parts, saves as texts } from '@/text'
import { copyIn } from '../game-page/copies'
import { PlayingElsewhere } from '../game-page/another-window'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { Question } from '../game-page/question'
import { BeforeOpening, OpeningProblem } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { usePicture } from '../game-page/slot-card'
import { useTexts } from '../language'
import { BareButton, Button } from '../parts/button'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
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
    <nav className="flex flex-col gap-3.75 low:gap-2.75">
      {view
        ? <Continue slot={slot} copy={last} client={saves.client} why={why ? load.refusals[why] : last ? null : menu.refusals.none} doing={opening.waiting ? load.buttons.opening : null} onClick={() => { if (slot) opening.load(slot) }} />
        : <Unknown {...saves} />}
      <OpeningProblem problem={opening.problem} />
      <Entry icon={Plus} main={!ready} onClick={onNewGame}>{newGame}</Entry>
      {/* senza nemmeno una partita non c'è niente da caricare */}
      {view?.slots.some((copy) => copy) && <Entry icon={FolderOpen} onClick={onLoad}>{menu.buttons.load}</Entry>}
      {leaving.silent && <Problem>{noAnswer}</Problem>}
      <div className="flex items-center gap-2.25 px-1 pt-2 text-[17px] low:pt-1.5">
        <span className="flex min-w-0 items-center gap-2 text-muted-foreground"><Icon of={User} /><span className="truncate">{player.username}</span></span>
        <BareButton icon={LogOut} off={false} doing={leaving.waiting ? signingOut : null} onClick={waiting.length ? () => setAsksOut(true) : leave} className="ml-auto shrink-0 gap-2.25 px-3.75 text-[17px] low:min-h-10.5">{out}</BareButton>
      </div>
      {elsewhere}
    </nav>
  )
}

interface ContinueProps {
  readonly slot: SlotNumber | null
  /** La copia più recente: null se non c'è ancora una partita. */
  readonly copy: ShownCopy | null
  readonly client: Saves['client']
  /** Perché non si può premere: sta scritto al posto di ciò che si riapre (SC-10). */
  readonly why: string | null
  readonly doing: string | null
  readonly onClick: () => void
}
/** «Continua», con la foto del negozio com'era e che cosa si riapre: negozio, giorno e ora (SC-21). */
function Continue({ slot, copy, client, why, doing, onClick }: ContinueProps) {
  const { menu, slots } = useTexts(texts), about = useId()
  return (
    <BareButton
      tone="main" label={doing ?? menu.buttons.continue} reason={about} off={!!why || !!doing} onClick={onClick}
      className="mb-1.5 h-27 w-full justify-start gap-4.5 p-2.5 pr-5 text-left text-[28px] leading-[1.15] low:mb-1 low:h-23 low:text-2xl"
    >
      {slot && copy && <Picture className="h-22 w-32 shrink-0 low:h-18 low:w-27"><LastPicture slot={slot} copy={copy} client={client} /></Picture>}
      <span className={cn('min-w-0', !copy && 'pl-3')}>
        {doing ?? menu.buttons.continue}
        <span id={about} className="mt-0.75 block text-xl leading-[1.15] font-normal [-webkit-text-stroke:0] low:text-[17px]">
          {why ?? (copy && <><span className="block truncate">{copy.summary.shop}</span>{slots.words.moment(copy.summary)}</>)}
        </span>
      </span>
    </BareButton>
  )
}

/** Il negozio com'era nell'ultima copia (PA-87). Una partita appena cominciata non ha ancora la sua immagine: si vede quella di sempre. */
function LastPicture({ slot, copy, client }: { readonly slot: SlotNumber; readonly copy: ShownCopy; readonly client: Saves['client'] }) {
  const picture = usePicture(client, slot, copy)
  // eslint-disable-next-line @next/next/no-img-element -- è un indirizzo di questa pagina, o un file già scaricato
  return <img src={picture ?? '/entry/shop.webp'} alt="" className={cn('absolute inset-0 size-full object-cover', !picture && 'object-right')} />
}

interface EntryProps { readonly icon: LucideIcon; readonly main?: boolean; readonly onClick: () => void; readonly children: string }
/** Una voce del menu: larga quanto il vassoio, con la sua icona. */
function Entry({ icon, main = false, onClick, children }: EntryProps) {
  return <BareButton tone={main ? 'main' : 'quiet'} off={false} onClick={onClick} className="h-15.5 w-full justify-start gap-4 rounded-[18px] px-5 text-xl low:h-13"><Icon of={icon} size={25} /><span>{children}</span></BareButton>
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
    <div className="flex flex-col items-start gap-3 pb-1.5">
      <Problem>{words.noAnswer}</Problem>
      <Button tone="quiet" doing={site.waiting ? looking : null} onClick={() => site.ask((stop) => client.look(stop), () => {})}>{buttons.retry}</Button>
    </div>
  )
}
