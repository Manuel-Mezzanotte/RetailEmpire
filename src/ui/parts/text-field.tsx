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
}

export function TextField({ label, value, onChange, problem, hint, secret = false, ...input }: TextFieldProps) {
  const id = useId(), { words } = useTexts(parts), [shown, setShown] = useState(false)
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="relative">
        <input
          {...input}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={secret && !shown ? 'password' : 'text'}
          // un nome, un'email o una password non sono parole da correggere
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={!!problem}
          aria-describedby={problem || hint ? `${id}-problem` : undefined}
          className={cn('h-10 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground aria-invalid:border-urgent', secret && 'pr-11')}
        />
        {secret && (
          <button
            type="button"
            aria-label={shown ? words.hidePassword : words.showPassword}
            title={shown ? words.hidePassword : words.showPassword}
            // chi sta scrivendo resta nella casella, con il cursore dov'era
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0.5 right-0.5 grid w-9 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:text-foreground"
          >
            <Icon of={shown ? EyeOff : Eye} />
          </button>
        )}
      </div>
      {/* La riga c'è sempre, anche vuota: se comparisse mentre si preme un pulsante, il pulsante si sposterebbe sotto il mouse. */}
      <p id={`${id}-problem`} aria-live="polite" className={cn('flex min-h-5 gap-1.5 text-sm', problem ? 'text-urgent' : 'text-muted-foreground')}>
        {problem ? <><span className="mt-0.5"><Icon of={CircleAlert} size={16} /></span>{problem}</> : hint}
      </p>
    </div>
  )
}
