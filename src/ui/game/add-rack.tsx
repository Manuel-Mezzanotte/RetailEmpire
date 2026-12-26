'use client'

import { tablet } from '@/text'
import { useTexts } from '../language'
import { usePageName } from '../parts/back'
import { Button, type ButtonProps } from '../parts/button'
import { useShop } from './shop'

/** «Aggiungi uno scaffale» (SC-162): Costruisci, già fra gli scaffali del retro. */
export function AddRack(look: Pick<ButtonProps, 'tone' | 'size' | 'className'>) {
  const { controls } = useShop(), from = usePageName(), { buttons } = useTexts(tablet)
  return <Button {...look} onClick={() => controls.go({ to: 'build', at: { category: 'stockroom', search: '', first: 0, of: null } }, from)}>{buttons.addRack}</Button>
}
