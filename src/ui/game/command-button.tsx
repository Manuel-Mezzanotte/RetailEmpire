'use client'

import { useRef } from 'react'
import type { Command } from '@/shared/commands'
import type { Reason } from '@/shared/reasons'
import { sayReason } from '@/text'
import { useKeys } from '../keys'
import { useLanguage } from '../language'
import { Button, type ButtonProps } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { useShop } from './shop'

interface CommandButtonProps extends Pick<ButtonProps, 'tone' | 'size' | 'icon' | 'className'> {
  /** L'azione, con un verbo. */
  readonly children: string
  readonly command: Command
  /** Perché non si può, com'è scritto nella pagina (docs/tecnica/formati.md, 6). Con `impossible` il pulsante non c'è proprio (SC-54). */
  readonly can: Reason | null
  /** È quello principale del suo riquadro: lo preme anche Invio (SC-165). */
  readonly main?: boolean
}

/** Un pulsante che dà un comando alle regole. Spento dice perché (SC-10): il motivo arriva con la pagina, qui non si calcola niente. */
export function CommandButton({ children, command, can, main = false, ...look }: CommandButtonProps) {
  const { controls } = useShop(), language = useLanguage(), place = useRef<HTMLSpanElement>(null)
  const give = (): void => { if (place.current) controls.give(command, place.current.getBoundingClientRect()) }
  useKeys('panel', (event) => enterPresses(event, main && !can ? { text: children, onClick: give } : undefined))
  if (can?.code === 'impossible') return null
  return <span ref={place} className="inline-flex"><Button {...look} why={can && sayReason(can, language)} onClick={give}>{children}</Button></span>
}
