'use client'

import { cn } from 'cn'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Time } from '@/shared/basics'
import type { AccountPage } from '@/shared/pages/account'
import { dayOf } from '@/shared/slots'
import { finance, format } from '@/text'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Back, PageName } from '../parts/back'
import { IconButton } from '../parts/button'
import { Photo, Picture } from '../parts/picture'
import { Scroller } from '../parts/scroller'
import { Tile } from '../parts/tile'
import { LostSales, MoreCauses, SHOWN_CAUSES } from './lost-sales'
import { Operation } from './operation'
import { SHOWN_DAYS, Week } from './week'

interface AccountProps {
  /** Il giorno che si guarda. `null` è oggi: passata la mezzanotte si vede già il giorno nuovo. */
  readonly day: number | null
  readonly onDay: (day: number | null) => void
}

/** Che cosa si ricorda del giorno scelto: tornati a quello di adesso si guarda «oggi», che dopo mezzanotte è già il giorno nuovo. */
export const dayToKeep = (day: number | null, now: Time): number | null => (day === dayOf(now) ? null : day)

/** «Conto» (SC-86): in alto l'utile del giorno, fra quelli della sua settimana; in mezzo i soldi, come un'operazione; sotto chi non ha comprato, e perché. */
export function Account({ day, onDay }: AccountProps) {
  const { page } = useLastPage<AccountPage>(useShop(), day === null ? { page: 'account' } : { page: 'account', of: day }), { words } = useTexts(finance).account
  if (!page) return null
  const turn = (to: number | null): void => onDay(dayToKeep(to, page.at)), hasMore = page.causes.length > SHOWN_CAUSES
  return (
    <PageName value={words.title}>
      <div className="flex h-full flex-col gap-3">
        <div className="empty:hidden"><Back /></div>
        <Scroller className={hasMore ? '' : 'pr-0 [scrollbar-gutter:auto]'}>
          {/* quando i motivi non ci stanno tutti, l'ultima fila sale un poco: così si vede che sotto ce ne sono altri (SC-72) */}
          <div className={`grid grid-rows-[1.3fr_.92fr_.94fr] gap-4 *:min-h-0 low:grid-rows-[1.18fr_.95fr_1fr] low:gap-2.75 narrow:grid-rows-[1.18fr_.95fr_1fr] narrow:gap-2.75 ${hasMore ? 'h-[calc(100%-44px)] low:h-[calc(100%-32px)] narrow:h-[calc(100%-32px)]' : 'h-full'}`}>
            <div className="grid grid-cols-[minmax(0,1fr)_372px] gap-3.5 low:grid-cols-[minmax(0,1fr)_300px] narrow:grid-cols-[minmax(0,1fr)_300px]">
              <Profit page={page} onTurn={turn} />
              <Customers page={page} />
            </div>
            <Operation rows={page.rows} />
            <LostSales key={page.day} page={page} />
          </div>
          {hasMore && <MoreCauses key={page.day} causes={page.causes.slice(SHOWN_CAUSES)} />}
        </Scroller>
      </div>
    </PageName>
  )
}

/** Quanto è grande la cifra dell'utile: più è lunga, più si stringe, ma non va mai a capo. */
const sizeOf = (letters: number): string => (letters <= 8 ? 'text-[94px] low:text-[52px] narrow:text-[52px]' : letters <= 10 ? 'text-[74px] low:text-[45px] narrow:text-[45px]' : 'text-[58px] low:text-[36px] narrow:text-[36px]')
const FRAMES = {
  gain: 'shadow-[0_6px_0_#0e7b50,inset_0_0_0_4px_#34c98a]', loss: 'shadow-[0_6px_0_#a8232f,inset_0_0_0_4px_#e8747d]', even: 'shadow-[0_6px_0_var(--color-edge),inset_0_0_0_4px_var(--color-muted)]',
}

/** L'utile del giorno, grande, e quello di ognuno dei suoi sette: verde se si è guadagnato, rosso se si è perso. */
function Profit({ page, onTurn }: { readonly page: AccountPage; readonly onTurn: (day: number | null) => void }) {
  const { words } = useTexts(finance).account, { income, fullMoney } = format[useLanguage()], { day, today, previous, next, rows } = page
  const profit = rows.find(({ row }) => row === 'profit')?.amount ?? 0, now = dayOf(page.at)
  return (
    <Tile className={`grid grid-cols-[426px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3.5 p-2.5 low:grid-cols-[262px_minmax(0,1fr)] low:p-2 narrow:grid-cols-[262px_minmax(0,1fr)] narrow:p-2 ${FRAMES[profit > 0 ? 'gain' : profit < 0 ? 'loss' : 'even']}`}>
      <div className="flex min-w-0 flex-col justify-center pl-5 low:pl-3.5 narrow:pl-3.5">
        <h2 aria-live="polite" className="strong text-[21px] leading-tight low:text-lg narrow:text-lg">{(today ? words.profitToday : words.profitOf)({ day })}</h2>
        <Amount cents={profit} className={`mt-2 -ml-1 leading-[0.95] tracking-[-0.055em] low:mt-0.5 low:-ml-0.5 narrow:mt-0.5 narrow:-ml-0.5 ${sizeOf((profit > 0 ? income : fullMoney)(profit).length)}`} />
        {/* i sette giorni si scelgono dalle colonne; quelli ancora prima, uno alla volta da qui */}
        {now > SHOWN_DAYS && (
          <div className="mt-4 flex gap-2 low:mt-1 narrow:mt-1">
            <IconButton icon={ChevronLeft} label={words.before} onClick={() => onTurn(previous)} className={cn('low:h-8 low:min-h-8 narrow:h-8 narrow:min-h-8', previous === null && 'invisible')} />
            <IconButton icon={ChevronRight} label={words.after} onClick={() => onTurn(next)} className={cn('low:h-8 low:min-h-8 narrow:h-8 narrow:min-h-8', next === null && 'invisible')} />
          </div>
        )}
      </div>
      <Week chosen={day} profit={profit} today={now} onDay={onTurn} />
    </Tile>
  )
}

/** Quanti hanno pagato e quanti sono usciti senza comprare. */
function Customers({ page: { receipts, without } }: { readonly page: AccountPage }) {
  const { words } = useTexts(finance).account, { count } = format[useLanguage()]
  return (
    <Tile className="grid grid-rows-[minmax(0,1fr)_auto] gap-2.25 p-2 low:gap-1.25 low:p-1.5 narrow:gap-1.25 narrow:p-1.5">
      <Picture className="h-full"><Photo of="line" at="60% 62%" /></Picture>
      <dl className="flex items-center justify-between gap-2 px-2 pb-1 leading-[1.1] font-semibold">
        <Many name={words.receipts({ receipts })} number={count(receipts)} className={receipts > 0 ? 'text-gain' : 'text-muted-foreground'} />
        <Many name={words.without({ customers: without })} number={count(without)} className={without > 0 ? 'text-missed' : 'text-muted-foreground'} />
      </dl>
    </Tile>
  )
}
const Many = ({ name, number, className }: { readonly name: string; readonly number: string; readonly className: string }) => (
  <div className="flex flex-row-reverse items-center gap-2"><dt className="max-w-27 text-balance">{name}</dt><dd className={`strong text-[34px] leading-none tracking-[-0.03em] low:text-[28px] narrow:text-[28px] ${className}`}>{number}</dd></div>
)
