'use client'

import { useRef } from 'react'
import type { OpeningPage } from '@/shared/pages/opening'
import { bars, sayCard } from '@/text'
import { CommandButton } from '../game/command-button'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'

/** «Apertura» (SC-133): scende dallo stato del negozio, nella barra in alto. */
export function OpeningWindow() {
  const page = usePage<OpeningPage>(useShop(), { page: 'opening' })
  return page && <Opened page={page} />
}

/** Il titolo è la riga dello stato: dice fino a quando vale, e cambia appena si preme il pulsante (SC-134). */
function Opened({ page: { says, can } }: { readonly page: OpeningPage }) {
  const { controls } = useShop(), { buttons } = useTexts(bars).opening, box = useRef<HTMLElement>(null)
  useOwnFocus(box)
  return (
    <Card
      ref={box} tabIndex={-1} name={sayCard(says, useLanguage())} onClose={() => controls.close()}
      className="pointer-events-auto w-drop starting:translate-x-0 starting:-translate-y-3"
    >
      {/* Invio apre, ma non chiude: premuto due volte per sbaglio farebbe tutte e due le cose */}
      <CommandButton command={{ do: 'shop.open' }} can={can.open} main>{buttons.open}</CommandButton>
      <CommandButton command={{ do: 'shop.close' }} can={can.close} tone="quiet">{buttons.close}</CommandButton>
    </Card>
  )
}
