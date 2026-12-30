'use client'

import { cn } from 'cn'
import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '../parts/button'
import { LanguageSwitch } from '../parts/language-switch'
import { Problem } from '../parts/problem'

interface AccountFormProps {
  /** Le caselle. */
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
  /** La registrazione: è la pagina più alta, e nelle finestre basse si stringe prima delle altre. */
  readonly tall?: boolean
  /** Cambia a ogni controllo: la tastiera va alla prima voce che non va. */
  readonly checked?: object
}

/** Ciò che registrazione e accesso hanno in comune: le caselle, il messaggio, i due pulsanti, le lingue (SC-184). */
export function AccountForm({ children, note, problem, submit, doing, onSubmit, other, tall = false, checked }: AccountFormProps) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const wrong = form.current?.querySelector<HTMLElement>('[aria-invalid=true]')
    wrong?.focus()
    // il browser porta in vista la casella, ma non il messaggio che le sta sotto
    form.current?.querySelector(`[id="${wrong?.getAttribute('aria-describedby')}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [checked])
  return (
    // Invio in una casella vale come il pulsante. Mentre si aspetta non parte niente: una richiesta alla volta (`useSite`)
    <form
      ref={form} noValidate data-tall={tall || undefined} className={cn('flex min-h-0 flex-col gap-3.75', tall ? 'has-aria-invalid:gap-2.75 short:gap-2 short:has-aria-invalid:gap-1.5' : 'low:gap-2.75')}
      onSubmit={(event) => { event.preventDefault(); onSubmit() }}
    >
      {/* con tanti messaggi insieme può non starci tutto: allora scorrono le caselle, e i pulsanti restano dove sono (SC-172) */}
      <div className="scrolls -mx-2 flex min-h-0 flex-col [gap:inherit] px-2">
        {children}
        {note}
      </div>
      {problem && <Problem>{problem}</Problem>}
      <Button submit tone="main" size="large" wide doing={doing} className={cn('mt-1.5 min-h-15.5 text-[23px]', tall ? 'short:mt-0 short:min-h-12 short:text-xl' : 'low:mt-0 low:min-h-13')}>{submit}</Button>
      <Button wide onClick={other.onClick} className={cn('mt-1 min-h-12.5 text-lg', tall ? 'short:mt-0.5 short:min-h-10' : 'low:min-h-11')}>{other.text}</Button>
      <div className="tray fixed top-5 right-5 rounded-[20px] px-1.75 pt-1.75 pb-3 low:top-3.5 low:right-3.5"><LanguageSwitch /></div>
    </form>
  )
}
