'use client'

import { useState } from 'react'
import { type Player, SIGN_IN_LIMITS } from '@/shared/account'
import { entry } from '@/text'
import { useTexts } from '../language'
import { TextField } from '../parts/text-field'
import { AccountForm } from './account-form'
import { signIn, type Trouble } from './site'

interface SignInProps {
  /** L'email scritta nella registrazione, per chi arriva da lì. */
  readonly startsWith: string
  readonly onEnter: (player: Player) => void
  readonly onCreateAccount: () => void
}

/** L'accesso (SC-18). */
export function SignIn({ startsWith, onEnter, onCreateAccount }: SignInProps) {
  const { words, buttons } = useTexts(entry).account
  const [who, setWho] = useState(startsWith), [password, setPassword] = useState('')
  const [trouble, setTrouble] = useState<Trouble | null>(null), [waiting, setWaiting] = useState(false)

  async function act(): Promise<void> {
    setTrouble(null)
    // una casella vuota non può essere giusta: non serve chiederlo al sito, che la conterebbe fra i tentativi
    if (!who.trim() || !password) return setTrouble({ no: { code: 'WRONG_CREDENTIALS' }, seconds: 0 })
    setWaiting(true)
    const reply = await signIn({ who: who.trim(), password })
    setWaiting(false)
    if ('answer' in reply) onEnter(reply.answer.player)
    else setTrouble(reply.trouble)
  }

  return (
    <AccountForm
      trouble={trouble}
      submit={{ label: buttons.signIn, doing: waiting ? buttons.signingIn : null, act }}
      other={{ label: buttons.createAccount, go: onCreateAccount }}
    >
      <TextField label={words.who} value={who} onChange={setWho} name="username" autoComplete="username" maxLength={SIGN_IN_LIMITS.who} autoFocus={!startsWith} />
      <TextField label={words.password} value={password} onChange={setPassword} name="password" autoComplete="current-password" maxLength={SIGN_IN_LIMITS.password} secret autoFocus={!!startsWith} />
    </AccountForm>
  )
}
