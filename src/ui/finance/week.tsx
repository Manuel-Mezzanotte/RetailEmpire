'use client'

import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { Cents } from '@/shared/basics'
import type { AccountPage } from '@/shared/pages/account'
import { finance, format } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { Picture } from '../parts/picture'

/** Quanti giorni ha il disegno. */
export const SHOWN_DAYS = 7
/** Il posto dei nomi dei giorni, sotto, e quello dell'ultima cifra, sopra. Il resto dell'altezza se lo dividono i giorni verdi e quelli rossi, con la stessa misura. */
const NAMES = 30, FIGURE = 24, FREE = `(100% - ${NAMES + FIGURE}px)`
/** Da «−1.000» in su la cifra si stringe: se no due giorni così, uno accanto all'altro, si leggono come una cifra sola. */
const LONG = 5

interface WeekProps {
  /** Il giorno che si guarda, e i suoi soldi: sono già nella pagina, mentre quelli degli altri arrivano un attimo dopo. */
  readonly chosen: number
  readonly money: Cents
  readonly today: number
  readonly onDay: (day: number) => void
}

/** I soldi di sette giorni, una colonna per uno: cliccandola si apre il conto di quel giorno (SC-86). Si va indietro di sette in sette, contando da oggi. */
export function Week({ chosen, money, today, onDay }: WeekProps) {
  const { words } = useTexts(finance).account, { count, change } = format[useLanguage()]
  const last = today - Math.floor((today - chosen) / SHOWN_DAYS) * SHOWN_DAYS, days = Array.from({ length: SHOWN_DAYS }, (_, i) => last - SHOWN_DAYS + 1 + i)
  const known = useMoney(days.filter((day) => day >= 1)), moneyOf = (day: number): Cents | undefined => (day === chosen ? money : known.get(day))
  const all = days.map((day) => moneyOf(day) ?? 0), least = Math.min(0, ...all), whole = Math.max(1, Math.max(0, ...all) - least)
  /** A che altezza è lo zero. */
  const ground = `${NAMES}px + ${(-least / whole).toFixed(4)} * ${FREE}`, heightOf = (cents: Cents): string => `${(Math.abs(cents) / whole).toFixed(4)} * ${FREE}`
  const round = (cents: Cents): string => `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${count(Math.round(Math.abs(cents) / 100))}`
  return (
    // sul rosa di un giorno in rosso il rosso e il grigio di una tessera non si leggono: qui sono quelli del vassoio
    <Picture tone={money > 0 ? 'gain' : money < 0 ? 'loss' : 'plain'} className="block h-full [--color-loss:var(--color-loss-on-tray,#bc2b36)] [--color-muted-foreground:var(--color-muted-on-tray,#51648a)]">
      <div className="absolute inset-x-3.5 top-2 bottom-1.5">
        <span className={cn('absolute inset-x-0 border-t-2', money > 0 ? 'border-[#8cc9ab]' : money < 0 ? 'border-[#e2a3a8]' : 'border-[#a9bdcc]')} style={{ bottom: `calc(${ground})` }} />
        <ul aria-label={words.week} className="grid h-full grid-cols-7">
          {days.map((day) => {
            const cents = moneyOf(day), isChosen = day === chosen
            // prima del primo giorno non c'è niente, e il posto resta vuoto
            if (day < 1) return <li key={day} aria-hidden />
            return (
              <li key={day}>
                <button
                  type="button" aria-current={isChosen ? 'date' : undefined}
                  aria-label={`${(day === today ? words.moneyToday : words.moneyOf)({ day })}${cents === undefined ? '' : `: ${change(cents)}`}`}
                  className="relative block size-full cursor-pointer rounded-[10px] text-center leading-none font-semibold whitespace-nowrap transition-colors hover:bg-white/45"
                  onClick={(event) => {
                    leaveAfterClick(event)
                    onDay(day)
                  }}
                >
                  {cents !== undefined && (
                    <>
                      <span
                        className={cn('absolute inset-x-1.5 rounded-lg', cents < 0 ? (isChosen ? 'bg-[#a8232f]' : 'bg-[#dc4a55]') : isChosen ? 'bg-[#0f8a56]' : 'bg-[#6fcaa0]')}
                        style={{ height: `calc(${heightOf(cents)})`, ...(cents < 0 ? { top: `calc(100% - (${ground}))` } : { bottom: `calc(${ground})` }) }}
                      />
                      <span className={cn('absolute inset-x-0', cents > 0 ? 'text-[#0a6b41]' : cents < 0 ? 'text-loss' : 'text-muted-foreground', round(cents).length > LONG && 'font-condensed tracking-[-0.02em]')} style={{ bottom: `calc(${ground} + 5px + ${heightOf(Math.max(0, cents))})` }}>{round(cents)}</span>
                    </>
                  )}
                  <span className={cn('absolute inset-x-0 bottom-1', isChosen ? 'strong text-foreground' : 'text-muted-foreground')}>{day === today ? words.today : words.shortDay({ day })}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </Picture>
  )
}

/** I soldi di più giorni insieme: ogni giorno è la sua pagina, e le regole la rimandano quando cambia. */
function useMoney(days: readonly number[]): ReadonlyMap<number, Cents> {
  const { rules } = useShop(), question = days.join(' '), [known, setKnown] = useState<ReadonlyMap<number, Cents>>(new Map())
  useEffect(() => {
    const watched = question.split(' ').map((of) => rules.watch<AccountPage>({ page: 'account', of: Number(of) }, (page) => {
      const money = page?.rows.find(({ row }) => row === 'total')?.amount
      if (page && money !== undefined) setKnown((now) => (now.get(page.day) === money ? now : new Map(now).set(page.day, money)))
    }))
    return () => { for (const { stop } of watched) stop() }
  }, [rules, question])
  return known
}
