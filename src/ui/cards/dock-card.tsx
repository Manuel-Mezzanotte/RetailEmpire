'use client'

import { Truck } from 'lucide-react'
import type { DockPage, DockSpot } from '@/shared/pages/dock'
import type { SpaceLeft } from '@/shared/pages/stockroom'
import { cards, sayCard, tablet } from '@/text'
import { AddRack } from '../game/add-rack'
import { Cutout } from '../game/miniature'
import { ProductName } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { FillBar } from '../parts/fill-bar'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { Store } from './at-dock'
import { Bottom, Frame, useCardPage } from './frame'
import { TITLE } from './linked'

/** La scheda dello scarico (SC-59): i suoi posti, uno per uno, quanto ne resta in magazzino, e che cosa si può fare. */
export function DockCard() {
  const page = useCardPage<DockPage>({ page: 'dock' }), { words } = useTexts(cards).dock, language = useLanguage()
  if (!page) return null
  // senza uno scaffale nel retro non c'è altro da fare: allora il pulsante blu è quello che lo compra, e lo preme anche Invio (SC-165)
  const isFirst = page.room.space === 0
  return (
    <Frame
      of="dock" name={words.name}
      bottom={(
        <Bottom>
          {!isFirst && <Store page={page} />}
          {/* quando lo spazio manca, o sta per mancare, si va dritti dove si compra (SC-162) */}
          <div className="pb-1.5"><AddRack main={isFirst} wide /></div>
        </Bottom>
      )}
    >
      {/* tre per riga e due file, come sul piazzale: la prima è quella più lontana */}
      <ol className="card-tiles">{page.crates.map((crate, index) => <Spot key={index} crate={crate} />)}</ol>
      <RoomInside room={page.room} />
      {/* i colli rimasti sul camion qui non si vedono: serve una frase (SC-56) */}
      {page.says.code === 'dock.holding' && <Tile className="flex items-center gap-3 px-3.5 pt-2.5 pb-3 leading-tight font-semibold text-warning"><Icon of={Truck} size={24} />{sayCard(page.says, language)}</Tile>}
    </Frame>
  )
}

/** L'asfalto dello scarico con le sue righe bianche: il pezzo della foto dove c'è un posto vuoto. */
const GROUND = 'bg-[url(/photos/crates.webp)] bg-[length:562px_326px] bg-[position:-373px_-108px]'

/** Un posto per un collo (ME-43): che cosa c'è e quanti pezzi, o «Libero». È alto uguale anche vuoto: portando via i colli non si sposta niente. */
function Spot({ crate }: { readonly crate: DockSpot | null }) {
  const { dock, goods } = useTexts(cards)
  return (
    <li className="tile col-span-2! p-1.75 pb-2.5 text-center leading-[1.15]">
      <Picture className={`mb-1.75 h-20.5 low:h-12.5 ${GROUND}`}>{crate && <Cutout model={crate.product} crate />}</Picture>
      {crate ? <ProductName product={crate.product} className={`${TITLE} justify-center text-center leading-[1.15]`} /> : <b className="strong block text-muted-foreground">{dock.words.free}</b>}
      <span className="block text-muted-foreground">{crate ? goods.words.units({ units: crate.units }) : dock.words.emptySpot}</span>
    </li>
  )
}

/** Quanto posto resta negli scaffali del retro. La parte piena della barra è la merce. Che cosa conta si legge fermando il mouse sul numero, o arrivandoci con Tab; chi ascolta lo sente insieme al resto (SC-59). */
function RoomInside({ room: { free, space } }: { readonly room: SpaceLeft }) {
  const { dock } = useTexts(cards), { info, words } = useTexts(tablet).products
  if (space === 0) return <Tile className="px-4 pt-3 pb-3.5 font-semibold">{words.noRacks}</Tile>
  return (
    <Tile className="relative flex items-center gap-3.5 px-4 pt-3 pb-3.5">
      <b className="strong shrink-0 text-lg">{dock.words.stockroom}</b>
      <FillBar value={space - free} of={space} className="min-w-8 flex-1" />
      <span tabIndex={0} title={info.room} onClick={leaveAfterClick} className="group/room shrink-0 rounded">
        <b className="strong">{dock.words.freePart({ whole: Math.floor((free * 100) / space) })}</b>
        <span className="on-bar absolute right-0 bottom-full z-2 mb-2 rounded-[13px] px-3 py-1.5 leading-tight not-group-focus-visible/room:sr-only">{info.room}</span>
      </span>
    </Tile>
  )
}
