'use client'

import { cn } from 'cn'
import { Plus, Truck } from 'lucide-react'
import { useRef } from 'react'
import { nameOf } from '@/catalog'
import type { OrderLine } from '@/shared/commands'
import type { CartLine } from '@/shared/pages/cart'
import type { OrderPage } from '@/shared/pages/order'
import { format, tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Badge } from '../../parts/amount'
import { Back } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { Scroller } from '../../parts/scroller'
import { Quantity, type StepperSize } from '../../parts/stepper'
import { useWindowSize } from '../../window-size'
import { Belt, columnsFor } from './belt'
import { groupName } from './groups'
import { Checkout } from './receipt'
import { ShownName } from './shown-name'
import { useCart } from './use-cart'

/** Quanti prodotti stanno su un nastro, e quanti su due; di più, sono tessere. In una finestra stretta su un nastro ce ne stanno quattro. */
const ONE_BELT = 4, TWO_BELTS = 10, TWO_NARROW = 8, NARROW = 1_300

/** Il carrello (SC-78): le confezioni sul nastro della cassa, ognuna con i suoi colli, che si possono ancora cambiare; a destra lo scontrino. */
export function Cart() {
  const shop = useShop(), { controls, memory } = shop, [{ group }, keep] = useMemory(memory, 'products'), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const { lines, put, change, bill, isNew } = useCart(), here = useRef<HTMLDivElement>(null), { sent = 0 } = usePage<OrderPage>(shop, { page: 'order' }) ?? {}
  const add = (): void => controls.go({ to: 'products', at: { page: 'order' } }, null)
  return (
    <div ref={here} className="grid h-full grid-cols-[minmax(0,1fr)_338px] gap-4.5 narrow:grid-cols-[minmax(0,1fr)_296px] narrow:gap-3.5">
      <div className={cn('flex min-h-0 flex-col gap-4.5 low:gap-3', lines.length === 0 && 'col-span-2')}>
        <header className="flex shrink-0 items-center gap-3">
          <Back home={{ name: group ? groupName(group, language) : buttons.order, go: () => keep({ page: 'order' }) }} />
          <h2 className="strong mr-auto pl-1 text-[27px] leading-none">{words.cart}</h2>
          <Button icon={Plus} onClick={add}>{buttons.addMore}</Button>
          <Button icon={Truck} onClick={() => controls.go({ to: 'products', at: { page: 'sent' } }, words.cart)}>{buttons.sent}{sent > 0 && <Badge>{sent}</Badge>}</Button>
        </header>
        {lines.length === 0 ? <Empty action={{ text: buttons.goOrder, onClick: add }}>{words.emptyCart}</Empty>
          : <Lines lines={lines} costs={bill?.lines ?? []} onChange={change} />}
      </div>
      {bill && bill.crates > 0 && lines.length > 0 && (
        <Checkout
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
  )
}

interface LinesProps {
  readonly lines: readonly OrderLine[]
  /** Pezzi e costo di ognuna: arrivano con il conto, un attimo dopo i colli. */
  readonly costs: readonly CartLine[]
  readonly onChange: ReturnType<typeof useCart>['change']
}

function Lines({ lines, costs, onChange }: LinesProps) {
  const { memory } = useShop(), isNarrow = useWindowSize().width < NARROW
  const rest = (line: OrderLine) => ({ line, cost: costs.find(({ product }) => product === line.product), onChange: (by: 1 | -1) => onChange(line.product, by) })
  if (lines.length > (isNarrow ? TWO_NARROW : TWO_BELTS)) {
    return <Scroller point={memory.point('cart')}><ul className="grid auto-rows-[minmax(112px,auto)] grid-cols-4 gap-3 narrow:grid-cols-3 low:auto-rows-[minmax(106px,auto)]">{lines.map((line) => <SmallTile key={line.product} {...rest(line)} />)}</ul></Scroller>
  }
  const isOne = lines.length <= ONE_BELT, most = isOne ? lines.length : Math.ceil(lines.length / 2), columns = columnsFor(most), belts = isOne ? [lines] : [lines.slice(0, most), lines.slice(most)]
  const look = columns === 5 || (isNarrow && columns === 4) ? 'five' : !isOne ? 'two' : columns === 4 ? 'four' : 'one'
  return (
    <div className="grid min-h-0 flex-1 auto-rows-fr gap-3.5 pb-1 low:gap-2.5">
      {belts.map((some, at) => (
        <Belt key={at} lines={some} columns={columns} half={!isOne}>
          {some.map((line) => <BeltTile key={line.product} {...rest(line)} look={look} />)}
        </Belt>
      ))}
    </div>
  )
}

interface LineProps {
  readonly line: OrderLine
  readonly cost: CartLine | undefined
  readonly onChange: (by: 1 | -1) => void
}

/** Le tessere sotto il nastro: più prodotti ci sono, più sono piccole. */
const LOOKS = {
  one: { tile: 'gap-4 px-4.5 pt-4 pb-5 low:gap-1.5 low:px-3 low:pt-2 low:pb-3', name: 'text-[23px] low:text-[19px]', size: 'huge' },
  four: { tile: 'gap-3 px-3.5 pt-3.5 pb-4.5 low:gap-1.5 low:pt-2 low:pb-2.75', name: 'text-xl', size: 'large' },
  two: { tile: 'gap-1.5 px-2.5 pt-2 pb-2.75 low:gap-0.75 low:px-2 low:pt-1.25 low:pb-2', name: 'text-[17px]', size: 'normal' },
  five: { tile: 'gap-1.5 px-2.25 pt-2 pb-2.75 low:gap-0.75 low:px-2 low:pt-1.25 low:pb-2', name: 'text-base', size: 'small' },
} as const satisfies Record<string, { tile: string; name: string; size: StepperSize }>

/** Quante lettere hanno insieme un nome e il suo costo, quando il nome si scrive più stretto. */
const ONE_ROW = 17
/** Un prodotto sotto la sua confezione: quanto costa, e quanti colli. */
function BeltTile({ line, cost, onChange, look }: LineProps & { readonly look: keyof typeof LOOKS }) {
  const { tile, name, size } = LOOKS[look], language = useLanguage(), isTight = !!cost && nameOf(line.product)[language].length + format[language].fullMoney(cost.cost).length > ONE_ROW
  return (
    <li className={cn('tile grid grid-cols-[minmax(0,1fr)] content-between leading-[1.15]', tile)}>
      {/* il costo resta sulla riga del nome, che se serve si stringe. «Latte senza lattosio» e «809,40 €» insieme non ci stanno: lì il costo va sotto, e il nome si legge intero (SC-183) */}
      <div className={cn('flex flex-wrap items-baseline justify-between gap-x-1.5', name)}><ShownName product={line.product} className={isTight ? 'font-condensed' : undefined} /><span className="ml-auto"><Cost of={cost} /></span></div>
      <Crates size={size} line={line} cost={cost} onChange={onChange} />
    </li>
  )
}

/** Lo stesso, quando sul nastro non ci starebbero: la confezione è nella tessera. */
function SmallTile({ line, cost, onChange }: LineProps) {
  const { words } = useTexts(tablet).products
  return (
    <li className="tile grid grid-cols-[58px_minmax(0,1fr)] gap-2.25 p-1.75 pb-2.25 leading-[1.15]">
      <Miniature model={line.product} className="h-full" />
      <div className="grid min-w-0 content-between">
        <ShownName product={line.product} className="after:absolute after:inset-y-0 after:left-0 after:w-16" />
        <div className="flex items-baseline justify-between gap-1.5 whitespace-nowrap"><span className="text-muted-foreground tabular-nums">{cost && words.units(cost)}</span><Cost of={cost} /></div>
        <Crates size="small" line={line} onChange={onChange} />
      </div>
    </li>
  )
}

function Cost({ of }: { readonly of: CartLine | undefined }) {
  const { fullMoney } = format[useLanguage()]
  return <b className="strong whitespace-nowrap tabular-nums">{of && fullMoney(of.cost)}</b>
}

/** Da «1.000 pezzi» in su si scrive più stretto, per stare fra i due pulsanti. */
const LONG = 9
/** «−, 2, +», e sotto «48 pezzi» dove non è già scritto accanto. */
function Crates({ line: { product, crates }, cost, size, onChange }: Pick<LineProps, 'line' | 'onChange'> & { readonly cost?: CartLine; readonly size: StepperSize }) {
  const { words } = useTexts(tablet).products, unit = cost && words.units(cost)
  return <Quantity size={size} value={crates} unit={unit} className={unit && unit.length > LONG ? 'font-condensed' : undefined} less={{ label: words.less({ product }), onClick: () => onChange(-1) }} more={{ label: words.more({ product }), onClick: () => onChange(1) }} />
}
