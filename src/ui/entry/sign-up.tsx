'use client'

import { useState } from 'react'
import { type Player, type SignUpProblems, signUpProblems } from '@/shared/account'
import { entry, parts } from '@/text'
import { useTexts } from '../language'
import { TextField } from '../parts/text-field'
import { useSite } from '../site'
import { AccountForm } from './account-form'
import { signUp } from './requests'

interface SignUpProps {
  readonly onEnter: (player: Player) => void
  /** L'email già scritta arriva anche all'accesso: chi scopre di avere un account non la riscrive. */
  readonly onHaveAccount: (email: string) => void
}
/** Le voci che non vanno. Che le due password siano uguali lo guarda solo la pagina. */
interface Problems extends SignUpProblems { readonly again?: true }
const NONE: Problems = {}

/** La registrazione (SC-17). */
export function SignUp({ onEnter, onHaveAccount }: SignUpProps) {
  const { words, buttons, refusals } = useTexts(entry).account, { noAnswer } = useTexts(parts).words, site = useSite()
  const [email, setEmail] = useState(''), [username, setUsername] = useState(''), [password, setPassword] = useState(''), [again, setAgain] = useState('')
  const [problems, setProblems] = useState(NONE)
  const fine = Object.keys(problems).length === 0

  function submit(): void {
    const asked = { email: email.trim(), username: username.trim(), password }
    const found: Problems = { ...signUpProblems(asked), ...(again !== password && { again: true }) }
    setProblems(found)
    if (Object.keys(found).length > 0) return
    site.ask(signUp(asked, site.silent), (answer) => ('player' in answer ? onEnter(answer.player) : setProblems(answer.problems)))
  }

  return (
    <AccountForm
      tall checked={problems}
      problem={site.silent && fine ? noAnswer : null}
      submit={buttons.signUp}
      doing={site.waiting ? buttons.signingUp : null}
      onSubmit={submit}
      other={{ text: buttons.haveAccount, onClick: () => onHaveAccount(email.trim()) }}
      note={
        // PA-05: un'email scritta male non la corregge nessuno, quindi qui si rilegge tutta, anche se è lunga
        <div className="px-1 pt-0.5 leading-[1.3] short:pt-0 short:leading-tight">
          <strong className="block min-h-6.5 text-xl leading-6.5 font-semibold wrap-anywhere short:min-h-5.5 short:text-lg short:leading-5.5">{email.trim()}</strong>
          <p className="text-muted-foreground">{words.checkTwice}</p>
        </div>
      }
    >
      <TextField
        large label={words.email} value={email} onChange={setEmail} name="email" autoComplete="email" inputMode="email" autoFocus
        problem={problems.email && { malformed: refusals.emailMalformed, taken: refusals.emailTaken }[problems.email]}
      />
      <TextField
        large label={words.username} value={username} onChange={setUsername} name="username" autoComplete="username"
        problem={problems.username && { malformed: refusals.usernameMalformed, taken: refusals.usernameTaken }[problems.username]}
      />
      {/* in una finestra bassa le due password stanno una accanto all'altra: così ci sta tutto (SC-169) */}
      <div className="grid gap-3.75 short:grid-cols-2 short:gap-2.5">
        <TextField
          large label={words.password} value={password} onChange={setPassword} name="password" autoComplete="new-password" secret
          problem={problems.password && { length: refusals.passwordLength, sameAsName: refusals.passwordSameAsName }[problems.password]}
        />
        <TextField
          large label={words.again} value={again} onChange={setAgain} name="again" autoComplete="new-password" secret
          problem={problems.again && refusals.passwordsDiffer}
        />
      </div>
    </AccountForm>
  )
}
