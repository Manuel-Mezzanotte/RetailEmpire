'use client'

import { useState } from 'react'
import { type Player, SIGN_IN_LIMITS } from '@/shared/account'
import { entry, parts } from '@/text'
import { useTexts } from '../language'
import { TextField } from '../parts/text-field'
import { useSite } from '../site'
import { AccountForm } from './account-form'
import { signIn, type Refused } from './requests'

interface SignInProps {
  /** L'email scritta nella registrazione, per chi arriva da lì. */
  readonly startsWith: string
  readonly onEnter: (player: Player) => void
  readonly onCreateAccount: () => void
}

/** L'accesso (SC-18). */
export function SignIn({ startsWith, onEnter, onCreateAccount }: SignInProps) {
  const { words, buttons, refusals } = useTexts(entry).account, { noAnswer } = useTexts(parts).words, site = useSite()
  const [who, setWho] = useState(startsWith), [password, setPassword] = useState(''), [refused, setRefused] = useState<Refused | null>(null)
  const why = refused && (refused === 'wrong' ? refusals.wrongCredentials : refusals.tooManyAttempts(refused))

  function submit(): void {
    // una casella vuota non può essere giusta: il sito la conterebbe fra i tentativi
    if (!who.trim() || !password) return setRefused('wrong')
    setRefused(null)
    site.ask(signIn({ who: who.trim(), password }), (answer) => ('player' in answer ? onEnter(answer.player) : setRefused(answer.refused)))
  }

  return (
    <AccountForm
      problem={site.silent && !refused ? noAnswer : why}
      submit={buttons.signIn}
      doing={site.waiting ? buttons.signingIn : null}
      onSubmit={submit}
      other={{ text: buttons.createAccount, onClick: onCreateAccount }}
    >
      <TextField large label={words.who} value={who} onChange={setWho} name="username" autoComplete="username" maxLength={SIGN_IN_LIMITS.who} autoFocus={!startsWith} />
      <TextField large label={words.password} value={password} onChange={setPassword} name="password" autoComplete="current-password" maxLength={SIGN_IN_LIMITS.password} secret autoFocus={!!startsWith} />
    </AccountForm>
  )
}
