'use client'

import { useEffect, useId, useRef } from 'react'
import type { SalePage } from '@/shared/pages/sale'
import { cards, parts } from '@/text'
import { CommandButton } from '../game/command-button'
import { ProductName } from '../game/names'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Why } from './button-row'
import { isRack } from './layout'

/** La domanda di «Vendi», al posto della scheda (SC-62): quanto torna, dove va la merce, chi resta senza un posto (CO-71). */
export function SaleQuestion({ page: { model, value, percent, goods, withoutShelf, last } }: { readonly page: SalePage }) {
  const { words } = useTexts(cards).sale, id = useId(), box = useRef<HTMLDivElement>(null)
  // chi legge ad alta voce sente la domanda, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  // una riga per prodotto: anche quelli finiti, se perdono il loro posto
  const products = [...new Set([...goods.map(({ product }) => product), ...withoutShelf])]
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <h3 id={id} className="font-semibold">{words.question}</h3>
      <p className="text-lg font-semibold">{percent === 0 ? words.nothing : words.share({ percent, value })}</p>
      {last && <p className="font-semibold text-warning">{last === 'checkout' ? words.lastCheckout : words.lastShelf}</p>}
      {products.length > 0 && (
        <div>
          <p className="pb-1 text-sm text-muted-foreground">{words.goods}</p>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {products.map((product) => {
              const { stockroom = 0, dock = 0 } = goods.find((one) => one.product === product) ?? {}
              return (
                <li key={product} className="px-3 py-1.5">
                  <div className="flex min-h-7 items-center gap-3">
                    <div className="min-w-0 flex-1"><ProductName product={product} /></div>
                    <div className="text-right text-sm font-semibold tabular-nums">
                      {stockroom > 0 && <span className="block">{words.toStockroom({ units: stockroom })}</span>}
                      {dock > 0 && <span className="block">{words.toDock({ units: dock })}</span>}
                    </div>
                  </div>
                  {withoutShelf.includes(product) && <span className="block text-sm text-warning">{isRack(model) ? words.withoutModule : words.withoutShelf}</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/** «Annulla» e il pulsante che dice l'azione, con la cifra che si incassa (SC-05). Se intanto non si può più, sotto si legge perché (SC-07). */
export function SaleChoices({ page: { id, value, can }, onCancel }: { readonly page: SalePage; readonly onCancel: () => void }) {
  const { buttons } = useTexts(cards).sale, { cancel } = useTexts(parts).buttons, reason = useId()
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button tone="quiet" onClick={onCancel}>{cancel}</Button>
        <CommandButton main command={{ do: 'furniture.sell', furniture: id, value }} can={can.sell} whyIn={reason}>{buttons.sellFor({ value })}</CommandButton>
      </div>
      {can.sell && <div id={reason} className="text-right text-sm text-muted-foreground"><Why>{can.sell}</Why></div>}
    </div>
  )
}
