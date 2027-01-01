'use client'

import { cn } from 'cn'
import { Banknote } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Cents } from '@/shared/basics'
import type { OrderLine } from '@/shared/commands'
import type { CartLine, CartPage } from '@/shared/pages/cart'
import { format, tablet } from '@/text'
import { CommandButton } from '../../game/command-button'
import { Name } from '../../game/names'
import { useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { Button } from '../../parts/button'
import { NoticeMark } from '../../parts/notice-mark'
import { Photo, Picture } from '../../parts/picture'
import { Tile } from '../../parts/tile'
import { useWindowSize } from '../../window-size'
import { groupName, groupOf } from './groups'
import { warningsOf, type Warning } from './warnings'

interface CheckoutProps {
  readonly bill: CartPage
  readonly isNew: boolean
  readonly onKeep: (lines: readonly OrderLine[]) => void
  readonly onPaid: () => void
}

/** La colonna a destra del carrello: quando arriva, lo scontrino (ME-28), ciò che conviene sapere prima (SC-201), e «Paga 67,50 €». */
export function Checkout({ bill, isNew, onKeep, onPaid }: CheckoutProps) {
  const { buttons } = useTexts(tablet).products, warnings = warningsOf(bill, useLanguage()), smaller = bill.smaller ?? [], isWarned = smaller.length > 0 || warnings.length > 0
  return (
    <div className="flex min-h-0 flex-col gap-3.5 pb-1.75 low:gap-2.5">
      <Arriving bill={bill} />
      <Receipt bill={bill} aboveNotice={isWarned} />
      {isWarned && <Beware smaller={smaller} warnings={warnings} onKeep={onKeep} />}
      {/* si paga ciò che è scritto qui, e la cifra è quella del pulsante (SC-07): finché il conto è ancora quello di prima, il clic non vale */}
      <CommandButton
        main wide whyAbove size="large" icon={Banknote} className="min-h-16.5 text-[23px] whitespace-nowrap low:min-h-13.5"
        can={bill.can.pay} command={isNew ? { do: 'goods.order', lines: bill.lines.map(({ product, crates }) => ({ product, crates })), cost: bill.total } : null} onDone={onPaid}
      >
        {buttons.pay({ total: bill.total })}
      </CommandButton>
    </div>
  )
}

/** Da quante lettere «12 in magazzino, 2 allo scarico» si scrive più stretto, per restare su una riga. */
const LONG = 28

/** A che ora, quanti colli, e dove andranno; se non ci stanno tutti, quanti ce ne stanno: il numero dell'ordine resta quello del carrello. Un ordine grande arriva in più volte, e ognuna ha la sua riga. */
function Arriving({ bill: { arrivals, crates, stockroom, dock, at: now } }: Pick<CheckoutProps, 'bill'>) {
  const { words } = useTexts(tablet).products, fit = stockroom + dock, goes = fit < crates ? words.goesPart({ crates, fit }) : words.goes({ stockroom, dock })
  if (arrivals.length === 0) return null
  return (
    <Tile className="grid shrink-0 grid-cols-[100px_minmax(0,1fr)] items-center gap-3.5 p-2 leading-tight">
      <Picture className="h-16.5 low:h-11"><Photo of="truck" /></Picture>
      <div>
        <ul className="scrolls max-h-16.5">
          {arrivals.map(({ at, crates }) => <li key={at} className={cn('strong', arrivals.length === 1 && 'text-[19px]')}>{arrivals.length === 1 ? words.arrives({ at, now }) : words.arrivesPart({ at, crates, now })}</li>)}
        </ul>
        {fit > 0 && <p className={cn('text-muted-foreground', goes.length > LONG && 'font-condensed')}>{goes}</p>}
      </div>
    </Tile>
  )
}

/** Fin qui i prodotti si leggono uno per uno; di più, reparto per reparto: ciò che si ordina è già scritto nelle tessere. In una finestra bassa, o con un avviso sotto, ce ne stanno meno. */
const MOST = { tall: 10, low: 8, aboveNotice: 4, aboveNoticeLow: 2 }
/** Sotto questa altezza la finestra è bassa. Con un avviso sotto lo è prima: se no all'avviso non resta posto, e «Tieni solo questi» non si vede. */
const LOW = 700, LOW_ABOVE_NOTICE = 900
/** I bordi a zigzag, sopra e sotto. */
const TORN = '[mask:conic-gradient(from_135deg_at_top,#0000,#000_1deg_89deg,#0000_90deg)_top/22px_51%_repeat-x,conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_bottom/22px_51%_repeat-x]'
const DASHES = 'border-dashed border-edge'

function Receipt({ bill: { lines, transport, total, after }, aboveNotice }: Pick<CheckoutProps, 'bill'> & { readonly aboveNotice: boolean }) {
  const language = useLanguage(), { fullMoney } = format[language], { words } = useTexts(tablet).products, isLow = useWindowSize().height < (aboveNotice ? LOW_ABOVE_NOTICE : LOW)
  const isShort = lines.length <= 4, most = aboveNotice ? (isLow ? MOST.aboveNoticeLow : MOST.aboveNotice) : isLow ? MOST.low : MOST.tall, groups = byGroup(lines), isTight = aboveNotice && groups.length > 1
  return (
    // con un avviso sotto lo scontrino tiene le sue poche righe: a scorrere è l'avviso
    <section aria-label={words.receipt} className={cn('drop-shadow-[0_3px_0_var(--color-edge)]', aboveNotice ? 'flex-[1_0_auto]' : 'min-h-0 flex-1')}>
      <div className={cn('flex h-full flex-col bg-white text-[17px] leading-tight', isLow ? 'px-4.5 py-4' : 'px-6 pt-7 pb-6.5', TORN)}>
        {!isLow && <h3 className={cn('strong border-b-2 pb-3 text-center text-xl leading-none', DASHES)}>{words.receipt}</h3>}
        <dl className={cn('scrolls flex min-h-0 flex-1 flex-col pb-1.5', !isLow && 'pt-3.5', isShort ? (isLow ? 'gap-1.5' : 'gap-3') : isLow ? 'gap-0.5' : 'gap-1')}>
          {lines.length > most && isTight && isLow
            // tre reparti e il trasporto qui non ci stanno, e una voce che si trova solo scorrendo sembra che manchi
            ? <Sum name={<b className="strong">{words.products({ products: lines.length })}</b>}>{fullMoney(total - transport)}</Sum>
            : lines.length > most
            ? groups.map(({ group, products, cost }) => <Sum key={group} name={<><b className="strong">{groupName(group, language)}</b>{!isTight && !isLow && <span className="block text-base text-muted-foreground">{words.products({ products })}</span>}</>} className={isLow ? undefined : 'pb-2'}>{fullMoney(cost)}</Sum>)
            : lines.map((line) => <Sum key={line.product} name={words.line(line)}>{fullMoney(line.cost)}</Sum>)}
          <Sum name={words.transport}>{fullMoney(transport)}</Sum>
        </dl>
        <dl className={cn('shrink-0 border-t-2', isLow ? 'pt-1.5' : 'pt-3', DASHES)}>
          <div className="flex items-baseline justify-between gap-3"><dt className="strong text-[21px]">{words.total}</dt><dd className={cn('strong leading-none tracking-[-0.03em] whitespace-nowrap tabular-nums', isLow ? 'text-[32px]' : 'text-[40px]')}>{fullMoney(total)}</dd></div>
          {/* senza i soldi per pagarlo non resta niente: allora il motivo sta sul pulsante. Il posto della riga però c'è sempre */}
          <div className={cn('flex min-h-5.5 items-baseline justify-between gap-3', isLow ? 'mt-1' : 'mt-2')}>{after !== null && <><dt className="text-muted-foreground">{words.after}</dt><dd className={cn('strong whitespace-nowrap tabular-nums', after < 0 ? 'text-loss' : 'text-gain')}>{fullMoney(after)}</dd></>}</div>
        </dl>
      </div>
    </section>
  )
}

function Sum({ name, className, children }: { readonly name: ReactNode; readonly className?: string; readonly children: string }) {
  return <div className={cn('flex shrink-0 items-baseline justify-between gap-3', className)}><dt className="min-w-0">{name}</dt><dd className="shrink-0 tabular-nums">{children}</dd></div>
}

interface GroupSum { readonly group: string; readonly products: number; readonly cost: Cents }
/** Quanto si spende in ogni reparto, nell'ordine in cui i reparti sono entrati nel carrello. */
const byGroup = (lines: readonly CartLine[]): readonly GroupSum[] =>
  [...Map.groupBy(lines, ({ product }) => groupOf(product))].map(([group, some]) => ({ group, products: some.length, cost: some.reduce((sum, { cost }) => sum + cost, 0) }))

interface BewareProps extends Pick<CheckoutProps, 'onKeep'> {
  /** L’ordine più piccolo, se questo non ci sta (ME-32). */
  readonly smaller: readonly OrderLine[]
  /** Ciò che manca nel negozio (SC-201). */
  readonly warnings: readonly Warning[]
}

/** Ciò che conviene sapere prima di pagare. Il pulsante sta sopra l'elenco: con tanti prodotti finirebbe sotto, dove non si vede. Se non ci sta tutto scorre insieme, e l'ordine più piccolo si legge per primo. */
function Beware({ smaller, warnings, onKeep }: BewareProps) {
  const { controls } = useShop(), { buttons, words } = useTexts(tablet).products
  return (
    <Tile className="flex min-h-0 flex-col gap-3 p-2.5 leading-tight narrow:p-2 low:gap-2.5">
      {smaller.length > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-3 pl-1">
          <h3 className="strong text-balance">{words.fits}</h3>
          <Button size="small" className="whitespace-nowrap" onClick={() => onKeep(smaller)}>{buttons.accept}</Button>
        </div>
      )}
      <div className="scrolls flex min-h-0 flex-col gap-2.5 low:gap-2">
        {smaller.length > 0 && (
          <ul className={cn('grid shrink-0 gap-x-3 gap-y-1 rounded-xl bg-muted px-2.5 py-2 low:py-1.5', smaller.length > 1 && 'grid-cols-2')}>
            {smaller.map((line) => <li key={line.product} className={words.line(line).length > LONG_LINE ? 'font-condensed' : undefined}>{words.line(line)}</li>)}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="flex shrink-0 flex-col gap-1.5">
            {warnings.map(({ text, group }) => (
              <li key={text} className="flex items-center gap-2.5">
                <NoticeMark level="warning" small />
                {group ? <Name onClick={() => controls.go({ to: 'products', at: { page: 'order', group, search: '' } }, words.cart)}>{text}</Name> : <span>{text}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Tile>
  )
}
/** «1 × Latte senza lattosio»: due per riga, da qui in su si scrive più stretto; se non basta va a capo, e non si taglia (SC-183). */
const LONG_LINE = 16
