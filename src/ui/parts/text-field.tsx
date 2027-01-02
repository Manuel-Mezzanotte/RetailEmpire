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
  /** Le caselle di registrazione e accesso: più alte, e la riga del messaggio compare solo quando c'è (SC-17, SC-18). */
  readonly large?: boolean
  /** Il nome della casella sta dentro, a destra, e il messaggio esce sotto senza spostare niente (se la finestra è bassa ha già il suo posto): «Nuova partita» (SC-22). */
  readonly within?: boolean
}

export function TextField({ label, value, onChange, problem, hint, secret = false, most, alone = false, large = false, within = false, ...input }: TextFieldProps) {
  const id = useId(), { words } = useTexts(parts), [shown, setShown] = useState(false), used = [...value].length
  return (
    <div className={cn('relative flex flex-col', large ? 'gap-1.75 short:gap-1' : 'gap-1.25')}>
      {!alone && !within && <label htmlFor={id} className={cn('pl-1 font-semibold', large && 'text-[17px] leading-tight short:text-base short:leading-tight')}>{label}</label>}
      <div className="relative">
        <input
          {...input}
          id={id}
          aria-label={alone || within ? label : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={secret && !shown ? 'password' : 'text'}
          // un nome, un'email o una password non sono parole da correggere
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={!!problem}
          aria-describedby={problem || hint ? `${id}-problem` : undefined}
          data-large={large || within || undefined}
          className={cn('field w-full px-4', alone ? 'h-13 text-[21px] font-semibold' : within ? 'h-15 pr-38 text-[22px] font-semibold short:h-11.5 short:text-[19px]' : large ? 'h-13.5 text-[19px] short:h-10.5 short:text-[17px]' : 'h-12 text-lg', secret && 'pr-15', most && 'pr-24')}
        />
        {within && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-muted-foreground">{label}</span>}
        {most && <span aria-hidden className={cn('pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center', used > most ? 'font-semibold text-loss' : 'text-muted-foreground')}>{words.used({ used, most })}</span>}
        {secret && (
          <button
            type="button"
            aria-label={shown ? words.hidePassword : words.showPassword}
            title={shown ? words.hidePassword : words.showPassword}
            // chi sta scrivendo resta nella casella, con il cursore dov'era
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShown(!shown)}
            className={cn('press absolute right-2 grid h-9.5 w-10.5 place-items-center rounded-[13px] [--thick:5px]', large ? 'top-1.25 short:top-1 short:h-7.5 short:rounded-[10px] short:[--thick:3px]' : 'top-0.5')}
          >
            <Icon of={shown ? EyeOff : Eye} />
          </button>
        )}
      </div>
      {/* Di solito la riga c'è sempre, anche vuota: se comparisse mentre si preme un pulsante, il pulsante si sposterebbe sotto il mouse. Quelle grandi si controllano solo dopo aver premuto. */}
      <p id={`${id}-problem`} aria-live="polite" className={cn('flex gap-1.5 pl-1 leading-tight', large ? 'font-semibold empty:-mt-1.75 short:empty:-mt-1' : within ? 'absolute inset-x-0 top-full pt-1 pl-1.5 narrow:font-condensed short:static short:min-h-6' : 'min-h-5.25', problem ? 'text-urgent' : 'text-muted-foreground')}>
        {problem ? <>{!large && <span className="mt-px"><Icon of={CircleAlert} size={18} /></span>}{problem}</> : hint}
      </p>
    </div>
  )
}
