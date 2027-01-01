'use client'

import { Tag, type LucideIcon } from 'lucide-react'
import { useId, useLayoutEffect, useRef } from 'react'
import type { ThingPage } from '@/shared/pages/furniture'
import type { Reason } from '@/shared/reasons'
import { cards } from '@/text'
import { useTexts } from '../language'
import { BareButton } from '../parts/button'
import { Why } from './why'

interface FootProps {
  /** «Pagato 150 €», «Se lo togli ti tornano 320 €». */
  readonly about: string
  readonly icon: LucideIcon
  readonly children: string
  readonly can: Reason | null
  readonly onClick: () => void
  /** Si torna dalla domanda, aperta con la tastiera: si riparte da qui. */
  readonly takesFocus: boolean
}
/**
 * In fondo a una scheda, staccato: ciò che fa perdere qualcosa, e a sinistra i suoi soldi (SC-54). Se non si può, al loro posto si legge perché
 * (SC-10): la riga resta alta uguale. Se non si potrà mai, il pulsante non c'è.
 */
export function Foot({ about, icon, children, can, onClick, takesFocus }: FootProps) {
  const id = useId(), place = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => { if (takesFocus) place.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  return (
    <div className="flex min-h-10.5 items-center justify-between gap-3 pt-1 pb-0.5 pl-1.5 leading-[1.15] text-muted-foreground">
      <span id={id} className="min-w-0 text-balance">{can && can.code !== 'impossible' ? <Why>{can}</Why> : about}</span>
      {can?.code !== 'impossible' && <span ref={place} className="inline-flex shrink-0"><BareButton tone="danger" icon={icon} className="h-9.5 gap-2 rounded-[13px] px-3.75" off={!!can} reason={can ? id : undefined} onClick={onClick}>{children}</BareButton></span>}
    </div>
  )
}

/** Quanto si è pagato, e «Vendi» (CO-70): in ogni scheda di un arredo, anche di uno che deve ancora arrivare. */
export function SellFoot({ page: { paid, can }, ...rest }: Pick<FootProps, 'onClick' | 'takesFocus'> & { readonly page: ThingPage }) {
  const { buttons, words } = useTexts(cards).thing
  return <Foot {...rest} about={words.paid({ paid })} icon={Tag} can={can.sell}>{buttons.sell}</Foot>
}
