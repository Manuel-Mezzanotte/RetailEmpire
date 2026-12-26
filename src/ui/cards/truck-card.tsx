'use client'

import type { TruckPage } from '@/shared/pages/truck'
import { cards } from '@/text'
import { useTexts } from '../language'
import { Frame, useCardPage } from './frame'
import { GoodsLine } from './goods-line'
import { Says } from './says'

/** La scheda del camion (SC-59): che cosa consegna e che cosa è rimasto a bordo. Quando se n'è andato si chiude. */
export function TruckCard() {
  const page = useCardPage<TruckPage>({ page: 'truck' }), { words } = useTexts(cards).truck
  return page && (
    <Frame of="truck" name={words.name}>
      <div className="flex flex-col gap-3">
        <Says>{page.says}</Says>
        <TruckGoods goods={page.goods} />
      </div>
    </Frame>
  )
}

/** Un prodotto per riga, con i suoi colli. In evidenza i pezzi che non hanno trovato posto: scendono appena se ne libera uno (ME-35). */
export function TruckGoods({ goods }: Pick<TruckPage, 'goods'>) {
  const { words } = useTexts(cards).truck
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {goods.map(({ product, units, crates, aboard }) => (
        <GoodsLine key={product} product={product} units={units}>
          <span className="block text-sm text-muted-foreground">{words.crates({ crates })}</span>
          {aboard > 0 && <span className="block text-sm font-semibold text-warning">{words.aboard({ units: aboard })}</span>}
        </GoodsLine>
      ))}
    </ul>
  )
}
