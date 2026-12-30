'use client'

import { Truck } from 'lucide-react'
import type { TruckPage } from '@/shared/pages/truck'
import { cards } from '@/text'
import { Cutout } from '../game/miniature'
import { useTexts } from '../language'
import { Icon } from '../parts/icon'
import { NoticeMark } from '../parts/notice-mark'
import { Photo, Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { Frame, useCardPage } from './frame'
import { FullName } from './full-name'

/** La scheda del camion (SC-59): che cosa consegna e che cosa è rimasto a bordo. Quando se n'è andato si chiude. */
export function TruckCard() {
  const page = useCardPage<TruckPage>({ page: 'truck' }), { words } = useTexts(cards).truck
  return page && <Frame of="truck" name={words.name}><Load page={page} /></Frame>
}

/** Quanti colli porta, e un prodotto per tessera. Quelle con dei pezzi ancora a bordo lo dicono al posto di quanti sono: scendono appena si libera un posto (ME-35). */
export function Load({ page: { says, goods } }: { readonly page: Pick<TruckPage, 'says' | 'goods'> }) {
  const { truck: { words }, goods: { words: { units: pieces } } } = useTexts(cards)
  return (
    <>
      <Tile className="grid grid-cols-[176px_minmax(0,1fr)] items-center gap-4 p-2 text-lg leading-tight font-semibold">
        {says.code === 'truck.holding' && <NoticeMark level="warning" corner />}
        <Picture className="h-36.5 low:h-26"><Photo of="openTruck" whole /></Picture>
        <div>
          <b className="strong block text-[46px] leading-none tracking-[-0.03em] low:text-[38px]">{words.crates({ crates: goods.reduce((sum, { crates }) => sum + crates, 0) })}</b>
          {says.code === 'truck.holding' && <span className="mt-1.5 block text-balance">{words.holding({ crates: says.crates })}</span>}
        </div>
      </Tile>
      <ul className="grid grid-cols-2 gap-2.5 low:gap-2">
        {goods.map(({ product, units, aboard }) => (
          <li key={product} className="tile grid grid-cols-[58px_minmax(0,1fr)] items-center gap-2.5 p-1.75 pb-2.25 leading-tight">
            <Picture className="h-14 low:h-11"><Cutout model={product} /></Picture>
            <div>
              <FullName product={product} className="text-lg leading-[1.08]" />
              {aboard > 0 ? <span className="flex items-center gap-1.25 font-semibold whitespace-nowrap text-warning"><Icon of={Truck} size={18} />{words.aboard({ units: aboard })}</span> : <span className="block text-muted-foreground">{pieces({ units })}</span>}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
