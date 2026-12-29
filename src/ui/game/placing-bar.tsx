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
import { Tile } from '../parts/tile'
import type { InHand, Now, Open } from './controls'
import { Miniature } from './miniature'
import { useShop } from './shop'

/** Per che cosa dopo non basterebbero i soldi (SO-13). */
export const SHORT = { checkout: 'shortCheckout', goods: 'shortGoods', bags: 'shortBags' } as const

/** La barra della posa (SC-40, SC-43): che cosa si ha in mano e quanto costa. Prende il posto di quella in basso. */
export function PlacingBar({ open, grid }: { readonly open: InHand; readonly grid: Now['grid'] }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(bars).placing, { cancel } = useTexts(parts).buttons
  const model = open.is === 'moving' ? open.what.model : open.model, { width, depth } = getFurniture(model), [another, setAnother] = useState(false)
  // con Maiusc giù ne resterà in mano un altro (SC-42)
  useHeldKeys(open.is === 'placing', (held) => setAnother(held.has('shift')))
  return (
    <BottomBar>
      <Tile className="flex items-center gap-3.5 p-1.5 pr-5">
        <Miniature model={model} className="h-16 w-20 shrink-0" />
        <div className="leading-tight whitespace-nowrap">
          <p><b className="strong text-[19px]">{open.is === 'moving' ? furnitureName(open.what, language) : nameOf(open.model)[language]}</b> <span className="ml-1 text-muted-foreground">{format[language].measures(width, depth)}</span></p>
          {open.is === 'moving' ? <p className="font-semibold">{words.free}</p> : <Costs open={open} another={another} />}
        </div>
      </Tile>
      {/* i tasti su due righe, come le frasi: in fila non ci starebbero, e a restringersi sarebbero il nome e il prezzo */}
      <div className="grid shrink-0 grid-cols-[auto_auto] gap-2 whitespace-nowrap">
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
      <p className="grid font-semibold">
        {costs.map((cost, index) => <span key={index} className={cn('[grid-area:1/1]', costs.length > 1 && another !== (index === 1) && 'invisible')}>{cost}</span>)}
      </p>
      <p className="text-muted-foreground">{quote && (quote.delivery > 0 ? words.arrives(quote) : words.atOnce)}</p>
      {why && why.code !== 'impossible' && <p className="font-semibold text-urgent">{sayReason(why, language)}</p>}
      {!why && quote?.short && <p className="flex items-center gap-1.5 font-semibold text-warning"><Icon of={TriangleAlert} size={18} />{words[SHORT[quote.short]]}</p>}
    </>
  )
}
