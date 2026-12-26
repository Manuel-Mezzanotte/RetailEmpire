'use client'

import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { getFurniture, nameOf } from '@/catalog'
import { bars, format, parts, sayReason } from '@/text'
import { useHeldKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { BarButton } from '../parts/bar'
import { BottomBar } from '../parts/bottom-bar'
import { Icon } from '../parts/icon'
import type { Now, Open } from './controls'
import { useShop } from './shop'

/** Per che cosa dopo non basterebbero i soldi (SO-13). */
const SHORT = { checkout: 'shortCheckout', goods: 'shortGoods', bags: 'shortBags' } as const

/** La barra della posa (SC-40): che cosa si ha in mano, quanto costa, quanto resta, quando arriva. Prende il posto di quella in basso. */
export function PlacingBar({ open: { model, price, quote }, grid }: { readonly open: Extract<Open, { is: 'placing' }>; readonly grid: Now['grid'] }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(bars).placing, { cancel } = useTexts(parts).buttons
  const { width, depth } = getFurniture(model), { money, measures } = format[language], why = quote?.can.buy
  const [another, setAnother] = useState(false)
  useHeldKeys(true, (held) => setAnother(held.has('shift')))
  // con Maiusc giù ne resterà in mano un altro (SC-42). Quanto resta è sempre dopo il prossimo clic, cioè dopo un acquisto solo (CO-42)
  const cost = !quote || quote.after === null ? money(price) : (another ? words.another : words.price)({ price: quote.price, after: quote.after })
  return (
    <BottomBar>
      <div className="grid grid-cols-[auto_auto] items-baseline gap-x-8 pr-6 pl-2">
        <p className="font-semibold">{nameOf(model)[language]} · {measures(width, depth)}</p>
        <p className="font-semibold">{cost}</p>
        <p className="text-sm">{quote && (quote.delivery > 0 ? words.arrives(quote) : words.atOnce)}</p>
        <p className="text-sm">
          {why && why.code !== 'impossible' && <span className="text-bar-urgent">{sayReason(why, language)}</span>}
          {!why && quote?.short && (
            <span className="flex items-center gap-1.5 text-bar-warning"><Icon of={TriangleAlert} size={16} />{words[SHORT[quote.short]]}</span>
          )}
        </p>
      </div>
      <BarButton byKey="R" onClick={() => controls.turn()}>{buttons.turn}</BarButton>
      <BarButton byKey="G" on={grid} onClick={() => controls.toggleGrid()}>{buttons.grid}</BarButton>
      <BarButton byKey="Esc" onClick={() => controls.close()}>{cancel}</BarButton>
    </BottomBar>
  )
}
