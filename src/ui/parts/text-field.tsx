'use client'

import { cn } from 'cn'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { useId, useState, type ComponentProps } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Icon } from './icon'

interface TextFieldProps extends Pick<ComponentProps<'input'>, 'autoComplete' | 'autoFocus' | 'inputMode' | 'maxLength' | 'name' | 'onBlur' | 'placeholder'> {
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => void
  /** Che cosa non va in questa voce: sta sotto la sua casella (SC-211). */
  readonly problem?: string | null
  /** Perché un pulsante è ancora spento, se dipende da ciò che manca qui (SC-10). Si legge nella stessa riga, finché non c'è un `problem`. */
  readonly hint?: string | null
  /** Una password: non si vede, e un occhio accanto la fa vedere (SC-17). */
  readonly secret?: boolean
  /** Dentro la casella, a destra, «20 su 24»: quante lettere si sono usate di quelle che `most` permette. Lo spazio per scrivere non finisce di colpo. */
  readonly most?: number
  /** Una casella sola in una finestra, come il nome dell'insegna: scritta più grande, e senza la riga dell'etichetta sopra. */
  readonly alone?: boolean
}

export function TextField({ label, value, onChange, problem, hint, secret = false, most, alone = false, ...input }: TextFieldProps) {
  const id = useId(), { words } = useTexts(parts), [shown, setShown] = useState(false), used = [...value].length
  return (
    <div className="flex flex-col gap-1.25">
      {!alone && <label htmlFor={id} className="pl-1 font-semibold">{label}</label>}
      <div className="relative">
        <input
          {...input}
          id={id}
          aria-label={alone ? label : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={secret && !shown ? 'password' : 'text'}
          // un nome, un'email o una password non sono parole da correggere
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={!!problem}
          aria-describedby={problem || hint ? `${id}-problem` : undefined}
          className={cn('field w-full px-4', alone ? 'h-13 text-[21px] font-semibold' : 'h-12 text-lg', secret && 'pr-12', most && 'pr-24')}
        />
        {most && <span aria-hidden className={cn('pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center', used > most ? 'font-semibold text-loss' : 'text-muted-foreground')}>{words.used({ used, most })}</span>}
        {secret && (
          <button
            type="button"
            aria-label={shown ? words.hidePassword : words.showPassword}
            title={shown ? words.hidePassword : words.showPassword}
            // chi sta scrivendo resta nella casella, con il cursore dov'era
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-1 right-1 grid w-10 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:text-foreground"
          >
            <Icon of={shown ? EyeOff : Eye} />
          </button>
        )}
      </div>
      {/* La riga c'è sempre, anche vuota: se comparisse mentre si preme un pulsante, il pulsante si sposterebbe sotto il mouse. */}
      <p id={`${id}-problem`} aria-live="polite" className={cn('flex min-h-5.25 gap-1.5 pl-1 leading-tight', problem ? 'text-urgent' : 'text-muted-foreground')}>
        {problem ? <><span className="mt-px"><Icon of={CircleAlert} size={18} /></span>{problem}</> : hint}
      </p>
    </div>
  )
}
