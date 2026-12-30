'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { BareButton } from '../parts/button'
import { enterPresses, type Choice } from '../parts/choice'

export interface Answer extends Pick<Choice, 'text' | 'onClick' | 'doing'> {
  /** La copia che si perde dando questa risposta (PA-109). */
  readonly lost?: string | null
  /** Quella che preme Invio. */
  readonly main?: boolean
}

interface QuestionProps {
  readonly title: string
  readonly about?: string | null
  readonly answers: readonly Answer[]
  readonly onCancel: () => void
  /** Ciò che c'è sopra le risposte: una casella, un messaggio, le copie che si perdono. */
  readonly children?: ReactNode
}

/** Una domanda con le risposte una sotto l'altra, che prende il posto di ciò che c'era (SC-23, SC-152). In fondo c'è «Annulla», come Esc. */
export function Question({ title, about, answers, onCancel, children }: QuestionProps) {
  const { cancel } = useTexts(parts).buttons, name = useId(), box = useRef<HTMLDivElement>(null), waiting = answers.some(({ doing }) => doing)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui; se c'è una casella si può già scrivere
  useEffect(() => (box.current?.querySelector('input') ?? box.current)?.focus({ preventScroll: true }), [])
  useKeys('confirm', (event) => {
    if (event.key !== 'Escape') return enterPresses(event, answers.find(({ main }) => main))
    if (!waiting) onCancel()
    return true
  })
  return (
    <div
      ref={box} role="group" aria-labelledby={name} aria-describedby={about ? `${name}-about` : undefined} tabIndex={-1} className="flex flex-col gap-4 wrap-anywhere outline-none low:gap-3"
      // il secondo clic di un doppio clic cade dove prima c'era un altro pulsante: non risponde a una domanda mai letta
      onClickCapture={(event) => { if (event.detail > 1) event.stopPropagation() }}
    >
      <div className="flex flex-col gap-1.5">
        <h2 id={name} className="strong text-[23px] leading-[1.15] tracking-[-0.01em] text-balance low:text-xl low:leading-[1.15]">{title}</h2>
        {about && <p id={`${name}-about`} className="text-lg leading-snug low:text-base low:leading-snug">{about}</p>}
      </div>
      {children}
      {/* fra un pulsante e l'altro c'è anche lo spessore di quello sopra */}
      <div className="flex flex-col gap-3.5 pb-1.5 low:gap-2.75">
        {answers.map(({ text, onClick, doing, lost, main }) => (
          <BareButton key={text} size="large" tone={main ? 'main' : 'quiet'} off={waiting && !doing} doing={doing} onClick={onClick} className="w-full low:min-h-11">
            {/* chi preme ha già letto che cosa si perde: sta dentro il pulsante, sotto l'azione */}
            <span className="flex flex-col">
              {text}
              {lost && <span className="text-base leading-tight font-normal text-balance text-muted-foreground">{lost}</span>}
            </span>
          </BareButton>
        ))}
        <BareButton size="large" tone="quiet" off={waiting} onClick={onCancel} className="w-full low:min-h-11">{cancel}</BareButton>
      </div>
    </div>
  )
}
