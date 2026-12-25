'use client'

import { CircleAlert } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Icon } from '../parts/icon'
import { LanguageSwitch } from '../parts/language-switch'
import { report } from '../report'
import type { Trouble } from './site'

interface AccountFormProps {
  /** Le caselle. Se non ci stanno scorrono loro: tutto il resto è fermo (SC-172). */
  readonly children: ReactNode
  /** Ciò che si rilegge prima di premere. */
  readonly note?: ReactNode
  readonly trouble: Trouble | null
  readonly submit: { readonly label: string; readonly doing: string | null; readonly act: () => Promise<void> }
  /** L'altra strada: «Ho già un account», «Crea un account». */
  readonly other: { readonly label: string; readonly go: () => void }
  /** Cambia a ogni controllo: la tastiera va alla prima voce che non va. */
  readonly checked?: object
}

/** Ciò che registrazione e accesso hanno in comune: le caselle, il messaggio, i due pulsanti, le lingue (SC-184). */
export function AccountForm({ children, note, trouble, submit, other, checked }: AccountFormProps) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const wrong = form.current?.querySelector<HTMLElement>('[aria-invalid=true]')
    wrong?.focus()
    // il browser porta in vista la casella, ma non il messaggio che le sta sotto
    form.current?.querySelector(`[id="${wrong?.getAttribute('aria-describedby')}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [checked])
  return (
    <form
      ref={form}
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        // Invio in una casella vale anche mentre si aspetta: il secondo non parte
        if (!submit.doing) submit.act().catch(report)
      }}
    >
      {/* il bordo della casella scelta esce un poco dalla casella: qui ha il suo posto */}
      <div className="-mx-2 flex min-h-0 flex-col overflow-y-auto px-2 pt-1">{children}</div>
      {note}
      <SiteTrouble trouble={trouble} />
      <div className="mt-1 flex flex-col gap-2">
        <Button submit size="large" doing={submit.doing} className="w-full">{submit.label}</Button>
        <Button tone="quiet" onClick={other.go} className="w-full">{other.label}</Button>
      </div>
      <div className="absolute top-4 right-4 rounded-xl bg-card p-1 shadow-md"><LanguageSwitch /></div>
    </form>
  )
}

/** Perché il sito non ha fatto ciò che gli si è chiesto, sopra il pulsante (SC-211). La riga c'è sempre: il pulsante non si sposta. */
export function SiteTrouble({ trouble }: { readonly trouble: Trouble | null }) {
  const { refusals } = useTexts(entry).account
  const say = ({ no, seconds }: Trouble): string => {
    if (no?.code === 'WRONG_CREDENTIALS') return refusals.wrongCredentials
    if (no?.code === 'TOO_MANY_REQUESTS') return refusals.tooManyAttempts({ minutes: Math.ceil(seconds / 60) })
    return refusals.unreachable
  }
  return (
    <p role="alert" className="flex min-h-5 shrink-0 gap-1.5 text-sm text-urgent">
      {trouble && <><span className="mt-0.5"><Icon of={CircleAlert} size={16} /></span>{say(trouble)}</>}
    </p>
  )
}
