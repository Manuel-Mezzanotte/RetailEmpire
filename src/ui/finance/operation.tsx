'use client'

import { Equal, Minus, PiggyBank, Plus } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { PAPER_BAGS } from '@/catalog'
import type { CatalogId, Cents } from '@/shared/basics'
import type { AccountPage, AccountRow } from '@/shared/pages/account'
import { finance } from '@/text'
import { Cutout } from '../game/miniature'
import { useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'

/** La merce comprata: due prodotti e un mazzo di buste di carta. Le costruzioni: uno scaffale accanto a un pezzo di muro con la finestra. */
const GOODS: readonly CatalogId[] = ['rice', 'penne', PAPER_BAGS], BUILDING: readonly CatalogId[] = ['wall-shelf-small', 'structure-wall-with-window']

/** Le caselle di SO-34 come un'operazione (SC-86): incassi − merce comprata − costruzioni − trasporto = soldi di oggi. */
export function Operation({ page: { rows, today, day } }: { readonly page: Pick<AccountPage, 'rows' | 'today' | 'day'> }) {
  const { info, words } = useTexts(finance).account
  return (
    <section aria-label={words.title} className="grid grid-cols-[1fr_34px_1fr_34px_1fr_34px_1fr_34px_1fr] items-center low:grid-cols-[1fr_30px_1fr_30px_1fr_30px_1fr_30px_1fr] narrow:grid-cols-[1fr_30px_1fr_30px_1fr_30px_1fr_30px_1fr]">
      {rows.map(({ row, amount }, i) => {
        // una casella che per una volta fa entrare dei soldi ha davanti il «+»: succede vendendo più arredi di quanti se ne comprano
        const [Sign, sign] = row === 'total' ? [Equal, words.equals] as const : amount > 0 ? [Plus, words.plus] as const : [Minus, words.minus] as const
        return (
          <Fragment key={row}>
            {i > 0 && <span role="img" aria-label={sign} className="z-1 -ml-px grid size-9 place-items-center rounded-full bg-foreground text-white shadow-[0_3px_0_#0d1a30] low:size-8 narrow:size-8"><Icon of={Sign} size={21} bold /></span>}
            <Tile money={amount === 0 ? undefined : amount > 0 ? 'gain' : 'loss'} className="relative grid h-full min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2.25 p-2 pb-2.5 text-center leading-[1.12] low:gap-1.25 low:p-1.5 narrow:gap-1.25 narrow:p-1.5">
              <PictureOf row={row} amount={amount} />
              {row === 'building' && <span className="absolute top-2 right-2"><Info about={words.building}>{info.building}</Info></span>}
              <div>
                <Amount cents={amount} className="block text-2xl leading-[1.12] tracking-[-0.02em] low:text-[19px] narrow:text-[19px]" />
                <span className="font-semibold whitespace-nowrap">{row !== 'total' ? words[row] : today ? words.totalToday : words.totalOf({ day })}</span>
              </div>
            </Tile>
          </Fragment>
        )
      })}
    </section>
  )
}

function PictureOf({ row, amount }: { readonly row: AccountRow['row']; readonly amount: Cents }): ReactNode {
  switch (row) {
    case 'income': return <Picture className="h-full"><Cutout model="checkout-compact" /></Picture>
    case 'goods': return <Picture className="h-full"><Group of={GOODS} /></Picture>
    case 'building': return <Picture className="h-full"><Group of={BUILDING} /></Picture>
    case 'transport': return <Picture className="h-full"><Photo of="truck" at="40% 40%" /></Picture>
    case 'total': return <Picture tone={amount > 0 ? 'gain' : amount < 0 ? 'loss' : 'plain'} className="h-full"><span className={amount > 0 ? 'text-gain' : amount < 0 ? 'text-loss' : ''}><Icon of={PiggyBank} size={66} /></span></Picture>
  }
}
/** Più cose una accanto all'altra, in piedi sulla stessa linea. */
const Group = ({ of }: { readonly of: readonly CatalogId[] }) => (
  <span className="absolute inset-x-[10%] inset-y-[14%] flex justify-center gap-1">{of.map((model) => <Cutout key={model} model={model} className="h-full min-w-0 bg-bottom" />)}</span>
)
