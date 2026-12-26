'use client'

import { useId, useLayoutEffect, useRef } from 'react'
import type { ThingPage } from '@/shared/pages/furniture'
import { cards } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { RowButton, Why } from './button-row'

interface MoveOrSellProps {
  readonly page: ThingPage
  readonly onSell: () => void
  /** Si torna dalla domanda, aperta con la tastiera: si riparte da «Vendi». */
  readonly takesFocus: boolean
}
/**
 * In fondo alla scheda di ogni arredo, anche di uno che deve ancora arrivare: quanto si è pagato, «Sposta» e, dall'altra parte, «Vendi» (SC-54).
 * Il motivo è uno: nella fase 1 «Sposta» non si spegne mai da solo.
 */
export function MoveOrSell({ page, onSell, takesFocus }: MoveOrSellProps) {
  const { controls } = useShop(), { buttons, words } = useTexts(cards).thing, { paid, can: { move, sell } } = page, id = useId(), sellPlace = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => { if (takesFocus) sellPlace.current?.querySelector('button')?.focus({ preventScroll: true }) }, [takesFocus])
  const look = { size: 'small', tone: 'quiet', className: 'text-sm', reason: id } as const
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm text-muted-foreground">{words.paid({ paid })}</p>
      {!(move?.code === 'impossible' && sell?.code === 'impossible') && (
        <div className="flex min-h-9 items-center gap-2">
          <RowButton {...look} can={move} onClick={() => controls.move(page)}>{buttons.move}</RowButton>
          {/* fra i due, accanto a «Vendi», c'è il posto per dire perché non si può: comparendo non sposta niente */}
          <div id={id} className="min-w-0 flex-1 text-right text-sm/tight text-balance text-muted-foreground"><Why>{sell ?? move}</Why></div>
          <span ref={sellPlace} className="inline-flex"><RowButton {...look} can={sell} onClick={onSell}>{buttons.sell}</RowButton></span>
        </div>
      )}
    </div>
  )
}
