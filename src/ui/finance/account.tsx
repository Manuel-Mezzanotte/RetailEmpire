'use client'

import { cn } from 'cn'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Time } from '@/shared/basics'
import type { AccountPage, AccountRow, Cause } from '@/shared/pages/account'
import type { OwnerSaying } from '@/shared/pages/saying'
import { dayOf } from '@/shared/slots'
import { finance, format, type Language } from '@/text'
import { placeName } from '../cards/chosen-name'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { goalOf } from '../notices/goal'
import { Back, PageName, usePageName } from '../parts/back'
import { Button, IconButton, leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { Scroller } from '../parts/scroller'

interface AccountProps {
  /** Il giorno che si guarda. `null` è oggi: passata la mezzanotte si vede già il giorno nuovo. */
  readonly day: number | null
  readonly onDay: (day: number | null) => void
}

/** Che cosa si ricorda del giorno scelto: tornati a quello di adesso si guarda «oggi», che dopo mezzanotte è già il giorno nuovo. */
export const dayToKeep = (day: number | null, now: Time): number | null => (day === dayOf(now) ? null : day)

/** «Conto» (SC-86): il giorno in cima, che si gira con ‹ e ›; a sinistra i soldi, a destra chi ha comprato, chi no e perché. */
export function Account({ day, onDay }: AccountProps) {
  const { page } = useLastPage<AccountPage>(useShop(), day === null ? { page: 'account' } : { page: 'account', of: day }), { words: { day: name }, account: { words } } = useTexts(finance)
  if (!page) return null
  const turn = (to: number | null): void => onDay(dayToKeep(to, page.at))
  return (
    <PageName value={words.title}>
      <div className="flex h-full flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-1">
          <Back className="mr-2" />
          <Turn icon={ChevronLeft} label={words.before} to={page.previous} onTurn={turn} />
          {/* largo come il giorno più lungo: girando, le frecce restano sotto il mouse */}
          <h2 aria-live="polite" className="min-w-72 text-center text-lg font-semibold">
            {name(page)}{page.today && <span className="font-normal text-muted-foreground">{`, ${words.soFar}`}</span>}
          </h2>
          <Turn icon={ChevronRight} label={words.after} to={page.next} onTurn={turn} />
        </header>
        <div className="flex min-h-0 flex-1 gap-between">
          <Money rows={page.rows} />
          <Customers key={page.day} page={page} />
        </div>
      </div>
    </PageName>
  )
}

/** Una delle due frecce. Dove non c'è un altro giorno resta al suo posto, invisibile, come quelle di una pagina di riquadri. */
function Turn({ icon, label, to, onTurn }: { readonly icon: typeof ChevronLeft; readonly label: string; readonly to: number | null; readonly onTurn: (day: number | null) => void }) {
  return <IconButton icon={icon} label={label} onClick={() => onTurn(to)} className={to === null ? 'invisible' : undefined} />
}

/** Le righe di SO-34. Le due somme hanno sopra un filo più scuro, e l'utile si legge per primo. */
export function Money({ rows }: Pick<AccountPage, 'rows'>) {
  const { info, words } = useTexts(finance).account, { fullMoney } = format[useLanguage()]
  const isSum = (row: AccountRow['row']): boolean => row === 'margin' || row === 'profit'
  return (
    <Part title={words.title}>
      <dl>
        {rows.map(({ row, amount }) => (
          <div key={row} className={cn('flex min-h-11 items-center justify-between gap-3 border-t border-border first:border-0', isSum(row) && 'border-foreground/60 font-semibold', row === 'profit' && 'text-xl')}>
            <dt>{words[row]}{row === 'goods' && <Info about={words.goods}>{info.goods}</Info>}</dt>
            <dd className="tabular-nums">{fullMoney(amount)}</dd>
          </div>
        ))}
      </dl>
    </Part>
  )
}

/** Quanti hanno pagato e quanti sono usciti senza comprare. Sotto, perché: ogni motivo porta dove si sistema (CL-98). */
export function Customers({ page: { receipts, without, causes, closing } }: { readonly page: Pick<AccountPage, 'receipts' | 'without' | 'causes' | 'closing'> }) {
  const { words } = useTexts(finance).account, { count } = format[useLanguage()]
  return (
    <Part title={words.customers}>
      <dl>
        {([['receipts', receipts], ['without', without]] as const).map(([name, customers]) => (
          <div key={name} className="flex min-h-11 items-center justify-between gap-3 border-t border-border first:border-0">
            <dt>{words[name]}</dt>
            <dd className={customers === 0 ? 'text-muted-foreground tabular-nums' : 'font-semibold tabular-nums'}>{count(customers)}</dd>
          </div>
        ))}
      </dl>
      <ul>
        {causes.map((cause) => <Why key={`${cause.cause} ${cause.product}`} cause={cause} />)}
        {/* chi esce perché si chiude non ha un motivo da sistemare (CL-134) */}
        {closing > 0 && <li className="border-t border-border py-2 text-muted-foreground">{words.closing({ customers: closing })}</li>}
      </ul>
    </Part>
  )
}
/** Un motivo in una riga. Cliccandolo si apre la fotografia dell'ultimo caso (CL-99), se c'è ancora. */
function Why({ cause: one }: { readonly cause: Cause }) {
  const { controls } = useShop(), { buttons, words } = useTexts(finance).account, from = usePageName(), [isOpen, setOpen] = useState(false)
  const { cause, product, customers, lost, moment, goTo } = one, goal = goalOf(goTo), why = words[cause]({ customers, lost })
  return (
    <li className="flex items-start gap-3 border-t border-border py-2">
      <Miniature model={product} className="size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        {/* il pulsante sta accanto al nome: sotto, la causa ha tutta la larghezza */}
        <div className="flex items-center justify-between gap-3 font-semibold">
          <ProductName product={product} />
          {goal && <Button tone="quiet" size="small" onClick={() => controls.go(goal, from)}>{buttons.goThere}</Button>}
        </div>
        {moment === null ? <p className="text-sm text-muted-foreground">{why}</p> : (
          <button
            type="button" aria-expanded={isOpen}
            className="-ml-1 flex min-h-8 cursor-pointer items-center gap-1 rounded-lg pr-2 text-left text-sm text-muted-foreground transition-colors hover:bg-accent"
            onClick={(event) => {
              leaveAfterClick(event)
              setOpen(!isOpen)
            }}
          >
            <Icon of={isOpen ? ChevronDown : ChevronRight} />{why}
          </button>
        )}
        {isOpen && <Moment of={one} />}
      </div>
    </li>
  )
}

/** Che cosa stavi facendo, al passato. TypeScript non può legare da sé il codice ai suoi dati: li tiene insieme il tipo di `then`. */
function sayOwner(then: OwnerSaying, language: Language): string {
  const text = finance[language].moment.owner.words[then.code] as string | ((data: OwnerSaying) => string)
  return typeof text === 'string' ? text : text(then)
}
/** Com'era il negozio quando se n'è accorto. Gli arredi sono solo nominati: da allora possono essere stati venduti, e dove si va lo dice «Portami lì». */
function Moment({ of: one }: { readonly of: Cause }) {
  const { words } = useTexts(finance).moment, language = useLanguage()
  if (one.moment === null) return null
  const said = one.cause === 'price' ? [words.price(one.moment)] : [
    one.moment.shelf ? words.shelf({ furniture: one.moment.shelf.furniture, place: placeName(one.moment.shelf.furniture.model, one.moment.shelf.shelf, language) }) : words.noShelf,
    words.goods(one.moment),
    sayOwner(one.moment.owner, language),
  ]
  return (
    <div className="mt-1 border-l-2 border-border pl-3 text-sm">
      <p className="text-muted-foreground">{words.last(one.moment)}</p>
      {said.map((sentence) => <p key={sentence}>{sentence}</p>)}
    </div>
  )
}

/** Un riquadro della pagina: il titolo, e sotto ciò che si legge, che scorre se non ci sta. */
function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-1 flex-col rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-1 shrink-0 font-semibold">{title}</h3>
      <Scroller>{children}</Scroller>
    </section>
  )
}
