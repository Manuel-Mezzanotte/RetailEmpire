'use client'

import { Equal, Minus, PiggyBank } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { PAPER_BAGS } from '@/catalog'
import type { CatalogId, Cents } from '@/shared/basics'
import type { AccountPage, AccountRow } from '@/shared/pages/account'
import { finance, format } from '@/text'
import { Cutout } from '../game/miniature'
import { useLanguage, useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'

/** Tre pezzi della spesa, uno accanto all'altro: la merce venduta. */
const GOODS: readonly CatalogId[] = ['rice', 'olive-oil', 'penne']
type Row = AccountRow['row']

/** Le righe di SO-34 come un'operazione (SC-86): incassi − merce = margine − buste − trasporto = utile. */
export function Operation({ rows }: Pick<AccountPage, 'rows'>) {
  const { info, words } = useTexts(finance).account, amountOf = (wanted: Row): Cents => rows.find(({ row }) => row === wanted)?.amount ?? 0
  return (
    <section aria-label={words.title} className="grid grid-cols-[1fr_26px_1fr_26px_1fr_26px_1fr_26px_1fr_26px_1fr] items-center">
      {rows.map(({ row, amount }, i) => {
        const Sign = row === 'margin' || row === 'profit' ? Equal : Minus
        return (
          <Fragment key={row}>
            {i > 0 && <span role="img" aria-label={Sign === Equal ? words.equals : words.minus} className="z-1 -ml-1.25 grid size-9 place-items-center rounded-full bg-foreground text-white shadow-[0_3px_0_#0d1a30] low:-ml-0.75 low:size-8 narrow:-ml-0.75 narrow:size-8"><Sign size={21} strokeWidth={3.4} aria-hidden /></span>}
            <Tile money={row === 'margin' || amount === 0 ? undefined : amount > 0 ? 'gain' : 'loss'} className="relative grid h-full min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2.25 p-2 pb-2.5 text-center leading-[1.12] low:gap-1.25 low:p-1.5 narrow:gap-1.25 narrow:p-1.5">
              <PictureOf row={row} share={amountOf('income') > 0 ? amountOf('margin') / amountOf('income') : null} profit={amountOf('profit')} />
              {row === 'goods' && <span className="absolute top-2 right-2"><Info about={words.goods}>{info.goods}</Info></span>}
              <div>
                <Part amount={amount} isPlain={row === 'margin'} />
                <span className="font-semibold whitespace-nowrap">{words[row]}</span>
              </div>
            </Tile>
          </Fragment>
        )
      })}
    </section>
  )
}
/** Il margine è un passaggio, non soldi che entrano: non ha né segno né colore, a meno che sia sotto zero. */
function Part({ amount, isPlain }: { readonly amount: Cents; readonly isPlain: boolean }) {
  const { fullMoney } = format[useLanguage()], look = 'block text-2xl leading-[1.12] tracking-[-0.02em] low:text-[19px] narrow:text-[19px]'
  return isPlain && amount >= 0 ? <b className={`strong whitespace-nowrap ${look}`}>{fullMoney(amount)}</b> : <Amount cents={amount} className={look} />
}

/** `share`: quanta parte degli incassi resta di margine; `null` se non si è venduto niente. */
function PictureOf({ row, share, profit }: { readonly row: Row; readonly share: number | null; readonly profit: Cents }): ReactNode {
  switch (row) {
    case 'income': return <Picture className="h-full"><Cutout model="checkout-compact" /></Picture>
    case 'goods': return (
      <Picture className="h-full">
        <span className="absolute inset-x-[10%] inset-y-[14%] flex justify-center gap-1">{GOODS.map((model) => <Cutout key={model} model={model} className="h-full min-w-0 bg-bottom" />)}</span>
      </Picture>
    )
    case 'margin': return <Picture className="h-full"><Slice share={share} /></Picture>
    case 'bags': return <Picture className="h-full"><Cutout model={PAPER_BAGS} /></Picture>
    case 'transport': return <Picture className="h-full"><Photo of="truck" at="40% 40%" /></Picture>
    case 'profit': return <Picture tone={profit > 0 ? 'gain' : profit < 0 ? 'loss' : 'plain'} className="h-full"><span className={profit > 0 ? 'text-gain' : profit < 0 ? 'text-loss' : ''}><Icon of={PiggyBank} size={66} /></span></Picture>
  }
}
/** Il cerchio: verde ciò che resta, rosa ciò che è costata la merce. Senza vendite è grigio: non è costato niente. */
const Slice = ({ share }: { readonly share: number | null }) => (
  <svg viewBox="0 0 100 100" className="absolute inset-0 m-auto h-[88%]" aria-hidden>
    <circle cx="50" cy="50" r="38" fill="none" stroke={share === null ? '#c3d0de' : '#f0a3a8'} strokeWidth="17" />
    <circle cx="50" cy="50" r="38" fill="none" stroke="#1f9d68" strokeWidth="17" pathLength="1" strokeDasharray={`${Math.min(1, Math.max(0, share ?? 0))} 1`} transform="rotate(-90 50 50)" />
  </svg>
)
