'use client'

import { TriangleAlert, Truck, Warehouse } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import type { OrderLine } from '@/shared/commands'
import type { CartLine, CartPage } from '@/shared/pages/cart'
import { format, tablet } from '@/text'
import { CommandButton } from '../../game/command-button'
import { Miniature } from '../../game/miniature'
import { Name, ProductName } from '../../game/names'
import { useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { Icon } from '../../parts/icon'
import { Scroller } from '../../parts/scroller'
import { Crates } from './crates'
import { useCart } from './use-cart'
import { warningsOf } from './warnings'

/** Il carrello (SC-78): i colli, che si possono ancora cambiare, e il conto con «Paga 34,50 €». `list`: il reparto che sta sotto, dove si torna se non si viene da altrove. */
export function Cart({ list }: { readonly list: string }) {
  const { controls, memory } = useShop(), [, keep] = useMemory(memory, 'products'), { buttons, words } = useTexts(tablet).products, { lines, put, change, bill, isNew } = useCart(), here = useRef<HTMLDivElement>(null)
  return (
    <div ref={here} className="flex h-full flex-col gap-between p-around">
      <header className="flex shrink-0 items-center gap-3">
        <Back home={{ name: list, go: () => keep({ page: 'order' }) }} />
        <h2 className="text-lg font-semibold">{words.cart}</h2>
      </header>
      {lines.length === 0 ? <Empty action={{ text: buttons.goOrder, onClick: () => controls.go({ to: 'products', at: { page: 'order' } }, null) }}>{words.emptyCart}</Empty> : (
        <div className="flex min-h-0 flex-1 gap-4">
          <Scroller>
            <ul className="flex flex-col gap-2">
              {lines.map((line) => <Line key={line.product} line={line} cost={bill?.lines.find(({ product }) => product === line.product)} onChange={(by) => change(line.product, by)} />)}
            </ul>
          </Scroller>
          <div className="flex w-88 shrink-0 flex-col rounded-2xl border border-border bg-card p-4">
            {bill && bill.crates > 0 && (
              <Bill
                bill={bill}
                isNew={isNew}
                onKeep={put}
                onPaid={() => {
                  put([])
                  // si vede che cosa si è appena ordinato, e quando arriva. Indietro non c'è più un carrello a cui tornare. Se intanto si è
                  // chiuso il tablet, o si è andati altrove, si resta dove si è
                  if (here.current) controls.go({ to: 'products', at: { page: 'sent' } }, null)
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** Un prodotto del carrello. I colli rispondono subito alla mano; pezzi e costo arrivano con il conto, un attimo dopo. */
function Line({ line: { product, crates }, cost, onChange }: { readonly line: OrderLine; readonly cost: CartLine | undefined; readonly onChange: (by: 1 | -1) => void }) {
  const language = useLanguage(), { buttons, words } = useTexts(tablet).products
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card py-2 pr-4 pl-2">
      <Miniature model={product} className="size-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold"><ProductName product={product} /></div>
        <p className="text-sm text-muted-foreground">{cost && words.units(cost)}</p>
      </div>
      <div className="flex items-center gap-1">
        <Button size="small" tone="quiet" label={words.less({ product })} onClick={() => onChange(-1)}>{buttons.less}</Button>
        <span className="min-w-20 text-center font-semibold">{words.crates({ crates })}</span>
        <Button size="small" tone="quiet" label={words.more({ product })} onClick={() => onChange(1)}>{buttons.more}</Button>
      </div>
      <span className="w-24 text-right font-semibold tabular-nums">{cost && format[language].fullMoney(cost.cost)}</span>
    </li>
  )
}

interface BillProps {
  readonly bill: CartPage
  readonly isNew: boolean
  readonly onKeep: (lines: readonly OrderLine[]) => void
  readonly onPaid: () => void
}

/** Il conto di ME-28, e ciò che conviene sapere prima di pagare (SC-201). */
function Bill({ bill, isNew, onKeep, onPaid }: BillProps) {
  const { controls } = useShop(), language = useLanguage(), { fullMoney } = format[language], { buttons, words } = useTexts(tablet).products, { lines, total, after, smaller } = bill, warnings = warningsOf(bill, language)
  return (
    <>
      <Scroller className="flex flex-col gap-4">
        <dl className="flex flex-col gap-1.5">
          <Sum name={words.goods(bill)}>{fullMoney(bill.goods)}</Sum>
          <Sum name={words.transport}>{fullMoney(bill.transport)}</Sum>
          <Sum name={words.total} className="border-t border-border pt-1.5 text-lg">{fullMoney(total)}</Sum>
          {after !== null && <Sum name={words.after}>{fullMoney(after)}</Sum>}
        </dl>
        <ul className="flex flex-col gap-2">
          {bill.arrivals.map((arrival) => <Note key={arrival.at} icon={Truck}>{words.arrives({ ...arrival, now: bill.at })}</Note>)}
          {bill.stockroom + bill.dock > 0 && <Note icon={Warehouse}>{words.goes(bill)}</Note>}
        </ul>
        {smaller && smaller.length > 0 && (
          <section className="flex flex-col items-start gap-2 rounded-xl bg-muted p-3">
            <h3 className="font-semibold">{words.fits}</h3>
            {/* il pulsante sta sopra l'elenco: con tanti prodotti finirebbe sotto, dove non si vede */}
            <Button size="small" tone="quiet" onClick={() => onKeep(smaller)}>{buttons.accept}</Button>
            <ul>{smaller.map((line) => <li key={line.product}><Crates {...line} /></li>)}</ul>
          </section>
        )}
        {warnings.length > 0 && <ul className="flex flex-col gap-2">{warnings.map(({ text, group }) => (
          <Note key={text} icon={TriangleAlert} tone="text-warning">
            {group ? <Name onClick={() => controls.go({ to: 'products', at: { page: 'order', group, search: '', first: 0 } }, words.cart)}>{text}</Name> : text}
          </Note>
        ))}</ul>}
      </Scroller>
      <footer className="mt-4 flex shrink-0 justify-end border-t border-border pt-4">
        {/* si paga ciò che è scritto qui, e la cifra è quella del pulsante (SC-07): finché il conto è ancora quello di prima, il clic non vale */}
        <CommandButton main whyAbove tone="final" size="large" can={bill.can.pay} command={isNew ? { do: 'goods.order', lines: lines.map(({ product, crates }) => ({ product, crates })), cost: total } : null} onDone={onPaid}>
          {buttons.pay({ total })}
        </CommandButton>
      </footer>
    </>
  )
}

function Sum({ name, className = '', children }: { readonly name: string; readonly className?: string; readonly children: string }) {
  return <div className={`flex items-baseline justify-between gap-3 ${className}`}><dt>{name}</dt><dd className="shrink-0 font-semibold tabular-nums">{children}</dd></div>
}
function Note({ icon, tone = 'text-primary', children }: { readonly icon: typeof Truck; readonly tone?: string; readonly children: ReactNode }) {
  return <li className="flex items-start gap-2"><span className={`mt-0.5 ${tone}`}><Icon of={icon} /></span>{children}</li>
}
