'use client'

import { useState } from 'react'
import type { Player } from '@/shared/account'
import { hasBeenHere } from './been-here'
import { SignIn } from './sign-in'
import { SignUp } from './sign-up'

/** Chi non è dentro si registra o entra. Chi non è mai entrato da qui vede prima la registrazione, gli altri l'accesso (SC-18). */
export function Account({ onEnter }: { readonly onEnter: (player: Player) => void }) {
  const [isNew, setNew] = useState(() => !hasBeenHere()), [email, setEmail] = useState('')
  if (isNew) return <SignUp onEnter={onEnter} onHaveAccount={(email) => { setEmail(email); setNew(false) }} />
  return <SignIn startsWith={email} onEnter={onEnter} onCreateAccount={() => setNew(true)} />
}
