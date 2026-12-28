'use client'

import { cn } from 'cn'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { getFurniture, nameOf } from '@/catalog'
import { bars, format, furnitureName, parts, sayReason } from '@/text'
import { useHeldKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { BarButton, HeldKey } from '../parts/bar'
import { BottomBar } from '../parts/bottom-bar'
import { Icon } from '../parts/icon'
import type { InHand, Now, Open } from './controls'
import { useShop } from './shop'

/** Per che cosa dopo non basterebbero i soldi (SO-13). */
export const SHORT = { checkout: 'shortCheckout', goods: 'shortGoods', bags: 'shortBags' } as const

/** La barra della posa (SC-40, SC-43): che cosa si ha in mano e quanto costa. Prende il posto di quella in basso. */
export function PlacingBar({ open, grid }: { readonly open: InHand; readonly grid: Now['grid'] }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(bars).placing, { cancel } = useTexts(parts).buttons
  const { width, depth } = getFurniture(open.is === 'moving' ? open.what.model : open.model), [another, setAnother] = useState(false)
  // con Maiusc giù ne resterà in mano un altro (SC-42)
  useHeldKeys(open.is === 'placing', (held) => setAnother(held.has('shift')))
  return (
    <BottomBar>
      <div className="grid grid-cols-[auto_auto] items-baseline gap-x-6 pr-3 pl-2">
        <p className="font-semibold">{open.is === 'moving' ? furnitureName(open.what, language) : nameOf(open.model)[language]} · {format[language].measures(width, depth)}</p>
        {open.is === 'moving' ? <p className="font-semibold">{words.free}</p> : <Costs open={open} another={another} />}
      </div>
      {/* i tasti su due righe, come le frasi: in fila non ci starebbero, e a restringersi sarebbero il nome e il prezzo */}
      <div className="grid shrink-0 grid-cols-[auto_auto] gap-x-1 whitespace-nowrap">
        <BarButton byKey="R" onClick={() => controls.turn()}>{buttons.turn}</BarButton>
        <BarButton byKey="G" on={grid} onClick={() => controls.toggleGrid()}>{buttons.grid}</BarButton>
        {/* ciò che si sposta è uno solo */}
        {open.is === 'placing' && <HeldKey byKey={words.shift} isDown={another}>{words.more}</HeldKey>}
        <BarButton byKey="Esc" onClick={() => controls.close()}>{cancel}</BarButton>
      </div>
    </BottomBar>
  )
}

/** Comprando: quanto costa, quanto resta, quando arriva. */
function Costs({ open: { price, quote }, another }: { readonly open: Extract<Open, { is: 'placing' }>; readonly another: boolean }) {
  const language = useLanguage(), { words } = useTexts(bars).placing, { money } = format[language], why = quote?.can.buy
  // quanto resta è sempre dopo il prossimo clic, cioè dopo un acquisto solo (CO-42)
  const costs = !quote || quote.after === null ? [money(price)] : [words.price, words.another].map((say) => say({ price: quote.price, after: quote.after ?? 0 }))
  return (
    <>
      {/* le due frasi sono una sull'altra e se ne vede una: premendo Maiusc la barra non si allarga, e i tasti restano dov'erano */}
      <p className="grid font-semibold whitespace-nowrap">
        {costs.map((cost, index) => <span key={index} className={cn('[grid-area:1/1]', costs.length > 1 && another !== (index === 1) && 'invisible')}>{cost}</span>)}
      </p>
      <p className="text-sm">{quote && (quote.delivery > 0 ? words.arrives(quote) : words.atOnce)}</p>
      <p className="text-sm">
        {why && why.code !== 'impossible' && <span className="text-bar-urgent">{sayReason(why, language)}</span>}
        {!why && quote?.short && (
          <span className="flex items-center gap-1.5 text-bar-warning"><Icon of={TriangleAlert} size={16} />{words[SHORT[quote.short]]}</span>
        )}
      </p>
    </>
  )
}
