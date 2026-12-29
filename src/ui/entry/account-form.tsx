'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '../parts/button'
import { LanguageSwitch } from '../parts/language-switch'
import { Problem } from '../parts/problem'

interface AccountFormProps {
  /** Le caselle. Se non ci stanno scorrono loro: tutto il resto è fermo (SC-172). */
  readonly children: ReactNode
  /** Ciò che si rilegge prima di premere. */
  readonly note?: ReactNode
  /** Che cosa non va, se non riguarda una voce sola: il sito che non risponde, i troppi tentativi (SC-211). */
  readonly problem: string | null
  readonly submit: string
  /** Che cosa succede mentre si aspetta il sito (SC-12). */
  readonly doing: string | null
  readonly onSubmit: () => void
  /** L'altra strada: «Ho già un account», «Crea un account». */
  readonly other: { readonly text: string; readonly onClick: () => void }
  /** Cambia a ogni controllo: la tastiera va alla prima voce che non va. */
  readonly checked?: object
}

/** Ciò che registrazione e accesso hanno in comune: le caselle, il messaggio, i due pulsanti, le lingue (SC-184). */
export function AccountForm({ children, note, problem, submit, doing, onSubmit, other, checked }: AccountFormProps) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const wrong = form.current?.querySelector<HTMLElement>('[aria-invalid=true]')
    wrong?.focus()
    // il browser porta in vista la casella, ma non il messaggio che le sta sotto
    form.current?.querySelector(`[id="${wrong?.getAttribute('aria-describedby')}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [checked])
  return (
    // Invio in una casella vale come il pulsante. Mentre si aspetta non parte niente: una richiesta alla volta (`useSite`)
    <form ref={form} noValidate className="flex min-h-0 flex-col" onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
      {/* il bordo della casella scelta esce un poco dalla casella: qui ha il suo posto. Più la finestra è bassa più le caselle si stringono: la registrazione ci sta tutta */}
      <div className="-mx-2 flex min-h-0 flex-col overflow-y-auto px-2 pt-1 [&_input]:h-[clamp(40px,40px+(100vh-720px)*0.065,48px)] [&_label]:leading-tight [&>*]:gap-[clamp(0px,(100vh-720px)*0.035,5px)]">{children}</div>
      {note}
      {/* la riga c'è sempre: se comparisse mentre si preme, il pulsante si sposterebbe sotto il mouse */}
      <div className="min-h-6 shrink-0">{problem && <Problem>{problem}</Problem>}</div>
      <div className="flex shrink-0 flex-col gap-2">
        <Button submit tone="main" size="large" doing={doing} className="w-full low:min-h-12.5">{submit}</Button>
        <Button tone="quiet" onClick={other.onClick} className="w-full">{other.text}</Button>
      </div>
      <div className="absolute top-4 right-4 rounded-xl bg-card p-1 shadow-md"><LanguageSwitch /></div>
    </form>
  )
}
