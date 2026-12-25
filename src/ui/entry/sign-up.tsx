'use client'

import { useRef, useState } from 'react'
import { type Player, type SignUpProblems, signUpProblems } from '@/shared/account'
import { entry } from '@/text'
import { useTexts } from '../language'
import { TextField } from '../parts/text-field'
import { AccountForm } from './account-form'
import { signUp, type Trouble } from './site'

interface SignUpProps {
  readonly onEnter: (player: Player) => void
  /** L'email già scritta arriva anche all'accesso: chi scopre di avere un account non la riscrive. */
  readonly onHaveAccount: (email: string) => void
}
/** Le voci che non vanno. Che le due password siano uguali lo guarda solo la pagina. */
interface Problems extends SignUpProblems { readonly again?: true }

/** La registrazione (SC-17). */
export function SignUp({ onEnter, onHaveAccount }: SignUpProps) {
  const { words, buttons, refusals } = useTexts(entry).account
  const [email, setEmail] = useState(''), [username, setUsername] = useState(''), [password, setPassword] = useState(''), [again, setAgain] = useState('')
  const [problems, setProblems] = useState<Problems>({}), [trouble, setTrouble] = useState<Trouble | null>(null), [waiting, setWaiting] = useState(false)
  /** La risposta di prima non è arrivata: la registrazione può essere già riuscita. */
  const lost = useRef(false)

  async function act(): Promise<void> {
    const asked = { email: email.trim(), username: username.trim(), password }
    const found: Problems = { ...signUpProblems(asked), ...(again !== password && { again: true }) }
    setTrouble(null)
    setProblems(found)
    if (Object.keys(found).length > 0) return
    setWaiting(true)
    const reply = await signUp(asked, lost.current)
    setWaiting(false)
    if ('answer' in reply) return onEnter(reply.answer.player)
    lost.current = reply.trouble.no === null
    if (reply.trouble.no?.code === 'SIGN_UP_REFUSED') setProblems(reply.trouble.no.problems)
    else setTrouble(reply.trouble)
  }

  return (
    <AccountForm
      checked={problems}
      trouble={trouble}
      submit={{ label: buttons.signUp, doing: waiting ? buttons.signingUp : null, act }}
      other={{ label: buttons.haveAccount, go: () => onHaveAccount(email.trim()) }}
      note={
        // PA-05: un'email scritta male non la corregge nessuno, quindi qui si rilegge tutta, anche se è lunga
        <div className="shrink-0 pt-[clamp(0px,(100vh-620px)*0.12,12px)] text-sm">
          <strong className="block min-h-5 font-semibold wrap-anywhere">{email.trim()}</strong>
          <p className="text-balance text-muted-foreground">{words.checkTwice}</p>
        </div>
      }
    >
      <TextField
        label={words.email} value={email} onChange={setEmail} name="email" autoComplete="email" inputMode="email" autoFocus
        problem={problems.email && { malformed: refusals.emailMalformed, taken: refusals.emailTaken }[problems.email]}
      />
      <TextField
        label={words.username} value={username} onChange={setUsername} name="username" autoComplete="username"
        problem={problems.username && { malformed: refusals.usernameMalformed, taken: refusals.usernameTaken }[problems.username]}
      />
      <TextField
        label={words.password} value={password} onChange={setPassword} name="password" autoComplete="new-password" secret
        problem={problems.password && { length: refusals.passwordLength, sameAsName: refusals.passwordSameAsName }[problems.password]}
      />
      <TextField
        label={words.again} value={again} onChange={setAgain} name="again" autoComplete="new-password" secret
        problem={problems.again && refusals.passwordsDiffer}
      />
    </AccountForm>
  )
}
