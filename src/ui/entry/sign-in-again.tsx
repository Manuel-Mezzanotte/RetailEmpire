'use client'

import { useState } from 'react'
import { SIGN_IN_LIMITS, type Player } from '@/shared/account'
import { entry, parts, saves as texts } from '@/text'
import { useTexts } from '../language'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { TextField } from '../parts/text-field'
import { useSite } from '../site'
import { signIn, type Refused } from './requests'

interface SignInAgainProps {
  /** Di chi è la partita aperta. */
  readonly player: Player
  /** In questo browser adesso è dentro un altro account (PA-125). */
  readonly another: boolean
  /** È rientrato lui: ciò che aspetta parte. */
  readonly onBack: () => void
  /** «Torna all'accesso»: la partita si chiude, e la sua copia resta in questo browser. */
  readonly onLeave: () => void
}

/** L'accesso è finito mentre si giocava (PA-122): si rientra sopra la partita, senza chiuderla. Con un altro account non si riapre (PA-125). */
export function SignInAgain({ player, another, onBack, onLeave }: SignInAgainProps) {
  const { words, buttons, refusals } = useTexts(entry).account, { access } = useTexts(texts), { noAnswer } = useTexts(parts).words, site = useSite()
  const [who, setWho] = useState(player.username), [password, setPassword] = useState(''), [refused, setRefused] = useState<Refused | 'another' | null>(null)
  const theirs = access.refusals.another({ username: player.username })
  const why = site.silent ? noAnswer : refused === null ? (another ? theirs : null) : refused === 'another' ? theirs : refused === 'wrong' ? refusals.wrongCredentials : refusals.tooManyAttempts(refused)

  function submit(): void {
    // una casella vuota non può essere giusta: il sito la conterebbe fra i tentativi
    if (!who.trim() || !password) return setRefused('wrong')
    setRefused(null)
    site.ask(signIn({ who: who.trim(), password }), (answer) => {
      if (!('player' in answer)) return setRefused(answer.refused)
      setPassword('')
      if (answer.player.id === player.id) onBack()
      else setRefused('another')
    })
  }

  return (
    <FullScreenNotice
      title={access.words.over} main={{ text: buttons.signIn, doing: site.waiting ? buttons.signingIn : null, onClick: submit }}
      other={{ text: access.buttons.toSignIn, onClick: onLeave }}
    >
      <div className="flex flex-col gap-3">
        {why && <Problem>{why}</Problem>}
        <TextField label={words.who} value={who} onChange={setWho} name="username" autoComplete="username" maxLength={SIGN_IN_LIMITS.who} />
        <TextField label={words.password} value={password} onChange={setPassword} name="password" autoComplete="current-password" maxLength={SIGN_IN_LIMITS.password} secret />
        <p className="text-base text-muted-foreground">{access.words.stays}</p>
      </div>
    </FullScreenNotice>
  )
}
