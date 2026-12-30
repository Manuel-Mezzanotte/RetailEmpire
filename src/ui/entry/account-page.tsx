'use client'

import { cn } from 'cn'
import { LogOut, Trash2 } from 'lucide-react'
import { use, useState, type ReactNode } from 'react'
import { SIGN_IN_LIMITS, type Player } from '@/shared/account'
import { entry, parts } from '@/text'
import { allIn } from '../game-page/copies'
import { Question } from '../game-page/question'
import { LostCopies } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { SLOTS } from '../game-page/slot-card'
import { useTexts } from '../language'
import { BareButton } from '../parts/button'
import { Avatar, Picture } from '../parts/picture'
import { Problem } from '../parts/problem'
import { TextField } from '../parts/text-field'
import { Tile } from '../parts/tile'
import { useSite } from '../site'
import { BeforeSigningOut } from './before-signing-out'
import { removeAccount, signOut, type Refused } from './requests'

interface AccountPageProps {
  readonly player: Player
  readonly saves: Saves
  /** Mentre si gioca: ferma la partita e ne fa una copia, prima di uscire dall'account. */
  readonly settle?: () => Promise<unknown>
  /** Qui dentro non c'è più nessuno: si torna alla pagina dell'accesso. */
  readonly onOut: () => void
}

/** «Account» (SC-156), dal menu e mentre si gioca: nome ed email si leggono e basta (PA-10). Si può uscire e, staccato in fondo, eliminare l'account. */
export function AccountPage({ player, saves, settle, onOut }: AccountPageProps) {
  const { words, buttons } = useTexts(entry).account, { noAnswer } = useTexts(parts).words, { client, latest } = saves, site = useSite(), avatar = use(Avatar)
  const [asks, setAsks] = useState<'out' | 'remove' | null>(null), waiting = saves.view?.waiting ?? []

  // se in un'altra scheda è entrato un altro, ricaricando si trova il suo menu
  const gone = (answer: 'out' | 'another'): void => (answer === 'out' ? onOut() : location.reload())
  /** Ciò che il sito non ha ancora parte adesso: si chiede solo se nemmeno così arriva (PA-121). */
  const askOut = (): void => site.ask(async (stop) => {
    await settle?.()
    if (latest()?.waiting.length && !(await client.send(stop))) return 'late'
    return signOut(player)(stop)
  }, (answer) => (answer === 'late' ? setAsks('out') : gone(answer)))
  /** Prima si rilegge che cosa c'è negli slot: si deve vedere tutto ciò che sparisce (PA-11). */
  const askRemove = (): void => site.ask((stop) => client.look(stop), () => setAsks('remove'))

  function beside(): ReactNode {
    if (asks === 'remove') return <Asking><BeforeRemoving player={player} saves={saves} onOut={onOut} onCancel={() => setAsks(null)} /></Asking>
    if (waiting.length && (asks === 'out' || (asks === null && site.silent))) {
      return <Asking><BeforeSigningOut waiting={waiting} doing={site.waiting ? buttons.signingOut : null} silent={site.silent} onOut={() => { setAsks('out'); site.ask(signOut(player), gone) }} onCancel={() => setAsks(null)} /></Asking>
    }
    return (
      <>
        <Fact name={words.username}>{player.username}</Fact>
        <Fact name={words.email}>{player.email}</Fact>
        <BareButton icon={LogOut} off={site.waiting} onClick={askOut} className="h-13.5 gap-3 rounded-2xl px-6 text-xl">{buttons.signOut}</BareButton>
        {site.silent && <Problem>{noAnswer}</Problem>}
        <BareButton tone="danger" icon={Trash2} off={site.waiting} onClick={askRemove} className="mt-auto mb-1.5 h-10.5 gap-2.25 self-end rounded-[14px] px-4.25 text-[17px]">{buttons.remove}</BareButton>
      </>
    )
  }
  return (
    <div className="grid h-full grid-cols-[minmax(0,420px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4.5">
      <Tile className="rounded-[22px] p-2.5">
        <Picture className={cn('h-full rounded-[14px]', settle && 'bg-[linear-gradient(180deg,#dfeaf2_0_78%,#c9d8e3_78%)]')}>
          {/* dal menu non si sa quale dei due proprietari ha la partita: al suo posto c'è l'insegna del gioco */}
          <span aria-hidden className={cn('absolute bg-contain bg-no-repeat', settle ? 'inset-x-0 bottom-[6%] h-[74%] bg-bottom' : 'inset-[8%] bg-center')} style={{ backgroundImage: settle ? `url(/photos/standing-${avatar}.webp)` : 'url(/logo/sign.webp)' }} />
        </Picture>
      </Tile>
      <div className="flex min-h-0 flex-col items-start gap-3.75">{beside()}</div>
    </div>
  )
}

function Fact({ name, children }: { readonly name: string; readonly children: string }) {
  return (
    <Tile className="w-full px-6.5 pt-5 pb-5.5 text-lg leading-[1.3]">
      <h3 className="text-muted-foreground">{name}</h3>
      <p className="strong truncate text-[30px] leading-[1.3] tracking-[-0.02em]">{children}</p>
    </Tile>
  )
}

/** Una domanda al posto delle due voci e dei pulsanti. Con tante partite scorre. */
const Asking = ({ children }: { readonly children: ReactNode }) => <Tile className="scrolls max-h-full w-full rounded-[22px] px-6.5 py-5">{children}</Tile>

/** Prima di eliminare l'account (PA-11, PA-12): le partite che spariscono, e la password riscritta. */
function BeforeRemoving({ player, saves: { client, view }, onOut, onCancel }: Pick<AccountPageProps, 'player' | 'saves' | 'onOut'> & { readonly onCancel: () => void }) {
  const { account } = useTexts(entry), { words, refusals } = account.removing, { noAnswer } = useTexts(parts).words, site = useSite()
  const [password, setPassword] = useState(''), [refused, setRefused] = useState<Refused | null>(null), some = SLOTS.some((slot) => allIn(view, slot).length)

  function remove(): void {
    // una casella vuota non può essere giusta: il sito la conterebbe fra i tentativi
    if (!password) return setRefused('wrong')
    setRefused(null)
    site.ask(removeAccount(player, password, client), (answer) => {
      if (answer === 'another') return location.reload()
      // `nobody`: l'accesso era finito, e non si è eliminato niente. Si rientra, e si riprova
      if (typeof answer === 'string') return onOut()
      setRefused(answer.refused)
    })
  }
  return (
    <Question
      title={words.question} about={some ? words.vanish : words.forGood} onCancel={onCancel}
      answers={[{ text: account.buttons.remove, main: true, doing: site.waiting ? account.buttons.removing : null, onClick: remove }]}
    >
      <LostCopies view={view} slots={SLOTS} className="grid-cols-2" />
      <TextField
        label={words.password} value={password} onChange={setPassword} name="password" autoComplete="current-password" maxLength={SIGN_IN_LIMITS.password} secret
        problem={refused && (refused === 'wrong' ? refusals.wrong : account.refusals.tooManyAttempts(refused))}
      />
      {site.silent && <Problem>{noAnswer}</Problem>}
    </Question>
  )
}
