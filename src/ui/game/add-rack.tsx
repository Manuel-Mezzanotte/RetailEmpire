'use client'

import { tablet } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { usePageName } from '../parts/back'
import { Button, type ButtonProps } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { useShop } from './shop'

interface AddRackProps extends Pick<ButtonProps, 'tone' | 'size' | 'className'> {
  /** È il pulsante principale del suo riquadro: lo preme anche Invio (SC-165). */
  readonly main?: boolean
}
/** «Aggiungi uno scaffale» (SC-162): Costruisci, già fra gli scaffali del retro. */
export function AddRack({ main = false, ...look }: AddRackProps) {
  const { controls } = useShop(), from = usePageName(), { buttons } = useTexts(tablet)
  const go = (): void => controls.go({ to: 'build', at: { category: 'stockroom', search: '', first: 0, of: null } }, from)
  useKeys('panel', (event) => enterPresses(event, main ? { text: buttons.addRack, onClick: go } : undefined))
  return <Button {...look} onClick={go}>{buttons.addRack}</Button>
}
