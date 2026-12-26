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
  /** Ciò che c'è sopra le risposte: una casella, o un messaggio. */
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
      ref={box} role="group" aria-labelledby={name} aria-describedby={about ? `${name}-about` : undefined} tabIndex={-1} className="flex flex-col gap-5 wrap-anywhere outline-none"
      // il secondo clic di un doppio clic cade dove prima c'era un altro pulsante: non risponde a una domanda mai letta
      onClickCapture={(event) => { if (event.detail > 1) event.stopPropagation() }}
    >
      <div className="flex flex-col gap-1">
        <h2 id={name} className="text-xl font-semibold text-balance">{title}</h2>
        {about && <p id={`${name}-about`}>{about}</p>}
      </div>
      {children}
      <div className="flex flex-col gap-2">
        {answers.map(({ text, onClick, doing, lost, main }) => (
          <BareButton key={text} size="large" tone={main ? 'main' : 'quiet'} off={waiting && !doing} doing={doing} onClick={onClick} className="w-full">
            {/* chi preme ha già letto che cosa si perde: sta dentro il pulsante, sotto l'azione */}
            <span className="flex flex-col">
              {text}
              {lost && <span className="text-sm font-normal text-balance text-muted-foreground">{lost}</span>}
            </span>
          </BareButton>
        ))}
        <BareButton size="large" tone="quiet" off={waiting} onClick={onCancel} className="w-full">{cancel}</BareButton>
      </div>
    </div>
  )
}
