'use client'

import { cn } from 'cn'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Time } from '@/shared/basics'
import type { AccountPage, AccountRow, Cause } from '@/shared/pages/account'
import { dayOf } from '@/shared/slots'
import { finance, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { goalOf } from '../notices/goal'
import { Back, PageName, usePageName } from '../parts/back'
import { Button, IconButton } from '../parts/button'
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
          <Customers page={page} />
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
function Why({ cause: { cause, product, customers, goTo } }: { readonly cause: Cause }) {
  const { controls } = useShop(), { buttons, words } = useTexts(finance).account, from = usePageName(), goal = goalOf(goTo)
  return (
    <li className="flex items-center gap-3 border-t border-border py-2">
      <Miniature model={product} className="size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold"><ProductName product={product} /></div>
        <p className="text-sm text-muted-foreground">{words[cause]({ customers })}</p>
      </div>
      {goal && <Button tone="quiet" size="small" onClick={() => controls.go(goal, from)}>{buttons.goThere}</Button>}
    </li>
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
