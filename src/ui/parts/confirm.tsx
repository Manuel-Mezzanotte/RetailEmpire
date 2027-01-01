'use client'

import { cn } from 'cn'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { Choices, enterPresses, type Choice } from './choice'

interface ConfirmProps {
  /** La domanda: «Vendere Scaffale 2?». */
  readonly title: string
  /** Le cifre. Arrivano di nuovo ogni volta che cambiano: mentre si legge il tempo corre (SC-07). */
  readonly children?: ReactNode
  /** Il pulsante che dice l'azione, con la cifra che si paga: «Vendi per 300 €». */
  readonly action: Choice
  readonly onCancel: () => void
}

/** La domanda, le cifre, «Annulla» e il pulsante che dice l'azione (SC-05). Esc annulla, Invio conferma. */
export function Confirm({ title, children, action, onCancel }: ConfirmProps) {
  const { buttons } = useTexts(parts), name = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  useKeys('confirm', (event) => {
    if (event.key !== 'Escape') return enterPresses(event, action)
    if (!action.doing) onCancel()
    return true
  })
  return (
    <div ref={box} role="group" aria-labelledby={name} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <h3 id={name} className="strong text-xl leading-tight text-balance">{title}</h3>
      {children}
      <Choices main={action} other={{ text: buttons.cancel, onClick: onCancel }} wide />
    </div>
  )
}

interface ConfirmPlaceProps {
  /** La conferma aperta, o niente. */
  readonly confirm: ReactNode
  /** Ciò che c'è di solito. */
  readonly children: ReactNode
  readonly className?: string
}

/**
 * La conferma prende il posto di ciò che c'era, nello stesso riquadro (SC-05). Sotto non si smonta niente: con «Annulla» si ritrova ciò che
 * si era scritto, il punto della lista e, con la tastiera, il pulsante da cui si era partiti.
 */
export function ConfirmPlace({ confirm, children, className }: ConfirmPlaceProps) {
  const from = useRef<Element | null>(null), asking = !!confirm
  useEffect(() => {
    if (!asking) return
    return () => { if (from.current instanceof HTMLElement) from.current.focus({ preventScroll: true }) }
  }, [asking])
  return (
    <div className={cn('grid min-h-0 *:[grid-area:1/1]', className)}>
      <div
        inert={asking}
        className={cn('min-h-0', asking && 'invisible')}
        // un clic fatto con Invio ne conta zero; dopo uno del mouse nessun pulsante resta scelto (SC-167)
        onClickCapture={(event) => { from.current = event.detail === 0 ? document.activeElement : null }}
      >
        {children}
      </div>
      {confirm}
    </div>
  )
}
