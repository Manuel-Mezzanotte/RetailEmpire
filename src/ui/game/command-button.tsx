'use client'

import { cn } from 'cn'
import { useRef } from 'react'
import type { Command } from '@/shared/commands'
import type { Reason } from '@/shared/reasons'
import { sayReason } from '@/text'
import { useKeys } from '../keys'
import { useLanguage } from '../language'
import { BareButton, Button, type ButtonProps } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { useShop } from './shop'

interface CommandButtonProps extends Pick<ButtonProps, 'tone' | 'size' | 'icon' | 'photo' | 'wide' | 'className' | 'whyAbove'> {
  /** L'azione, con un verbo. */
  readonly children: string
  /** `null`: ciò che si legge non è ancora la risposta all'ultima domanda. Dura un attimo, e un clic non vale. */
  readonly command: Command | null
  /** Perché non si può, com'è scritto nella pagina (docs/tecnica/formati.md, 6). Con `impossible` il pulsante non c'è proprio (SC-54). */
  readonly can: Reason | null
  /** È quello principale del suo riquadro: è blu, se `tone` non dice altro, e lo preme anche Invio (SC-165). */
  readonly main?: boolean
  /** Che cosa succede quando le regole hanno detto di sì. */
  readonly onDone?: () => void
  /** Il motivo lo scrive chi lo chiama, nell'elemento con questo `id`: qui il pulsante si spegne e basta. */
  readonly whyIn?: string
}

/** Un pulsante che dà un comando alle regole. Spento dice perché (SC-10): il motivo arriva con la pagina, qui non si calcola niente. */
export function CommandButton({ children, command, can, main = false, tone = main ? 'main' : 'quiet', wide = false, onDone, whyIn, whyAbove, className, ...rest }: CommandButtonProps) {
  const { controls } = useShop(), language = useLanguage(), place = useRef<HTMLSpanElement>(null), look = { ...rest, tone, className: cn(wide && 'w-full', className) }, isWaiting = useRef(false)
  const give = (): void => {
    // un doppio clic è un comando solo: finché le regole non hanno risposto al primo, il secondo non vale. Un ordine si paga una volta
    if (!command || !place.current || isWaiting.current) return
    isWaiting.current = true
    controls.give(command, place.current.getBoundingClientRect(), (done) => {
      isWaiting.current = false
      if (done) onDone?.()
    })
  }
  useKeys('panel', (event) => enterPresses(event, main && !can ? { text: children, onClick: give } : undefined))
  if (can?.code === 'impossible') return null
  // quel lavoro aspetta già: lo dice il pulsante stesso, spento, e accanto non serve un motivo (SC-58, PA-128)
  const listed = can?.code === 'work.listed' ? sayReason(can, language) : null
  return (
    <span ref={place} className={cn('inline-flex', wide && 'w-full')}>
      {listed
        ? <BareButton {...look} off label={`${children}: ${listed}`}>{listed}</BareButton>
        : whyIn
        ? <BareButton {...look} off={!!can} reason={can ? whyIn : undefined} onClick={give}>{children}</BareButton>
        : <Button {...look} wide={wide} whyAbove={whyAbove} why={can && sayReason(can, language)} onClick={give}>{children}</Button>}
    </span>
  )
}
