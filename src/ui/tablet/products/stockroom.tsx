'use client'

import { cn } from 'cn'
import { Package, Plus, ShoppingCart, Warehouse } from 'lucide-react'
import { getGoods, nameOf } from '@/catalog'
import type { Stock } from '@/shared/pages/stock'
import type { StockroomGoods, StockroomPage } from '@/shared/pages/stockroom'
import { format, tablet } from '@/text'
import { AddRack } from '../../game/add-rack'
import { Cutout } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back, PageName, usePageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { Empty } from '../../parts/empty'
import { FillBar } from '../../parts/fill-bar'
import { Picture } from '../../parts/picture'
import { RoomLeft } from '../../parts/room-left'
import { Segments } from '../../parts/segments'
import { Catalog, CatalogTitle } from '../grid'
import { Racks } from './racks'
import { ShownName } from './shown-name'
import { withAtLeast } from './use-cart'

/** «Da riordinare» (ME-70). */
type Short = StockroomGoods & { readonly stock: Stock }
const isShort = (goods: StockroomGoods): goods is Short => (goods.stock?.crates ?? 0) > 0

/**
 * «Magazzino» (SC-80): in alto quanto posto resta, sotto una tessera per prodotto con ciò che non è ancora in sala, e in cima quelli da
 * riordinare; o gli scaffali del retro, uno per uno (SC-81), anche per scegliere un modulo per un prodotto (SC-224).
 */
export function Stockroom({ inRacks }: { readonly inRacks: boolean }) {
  const shop = useShop(), { controls, memory } = shop, page = usePage<StockroomPage>(shop, { page: 'stockroom' }), { buttons, words } = useTexts(tablet).products, [{ assign }, keep] = useMemory(memory, 'products')
  if (!page) return null
  const { room: { free, space }, freeModules, goods, racks } = page, showRacks = inRacks && racks.length > 0, short = goods.filter(isShort), others = goods.filter((some) => !isShort(some))
  return (
    <PageName value={buttons.stockroom}>
      <div className="flex h-full flex-col gap-4 low:gap-3">
        <header className="flex shrink-0 items-center gap-4">
          {/* mentre si sceglie un modulo si torna indietro con «Annulla» */}
          {!(showRacks && assign) && <Back />}
          {racks.length > 0 && (
            <Segments
              label={words.view} chosen={showRacks ? 'racks' : 'stockroom'} onChoose={(id) => keep({ page: id, assign: null })}
              all={[{ id: 'stockroom', name: buttons.goods, icon: Package }, { id: 'racks', name: buttons.racks, icon: Warehouse }]}
            />
          )}
          <div className="ml-auto flex min-w-0 items-center gap-4">
            <RoomLeft room={page.room} freeModules={freeModules} />
            {/* senza uno scaffale, o quando si legge «Libero lo 0%» (SC-162) */}
            {(space === 0 || free * 100 < space) && <AddRack />}
          </div>
        </header>
        {showRacks ? <Racks racks={racks} assign={assign} /> : goods.length > 0
          ? (
            <Catalog columns="wide" point={memory.point('stockroom')}>
              {short.length > 0 && <CatalogTitle>{words.toReorder}</CatalogTitle>}
              {short.map((some) => <ReorderTile key={some.product} goods={some} />)}
              {short.length > 0 && others.length > 0 && <CatalogTitle>{words.stored}</CatalogTitle>}
              {others.map((some) => <GoodsTile key={some.product} goods={some} />)}
            </Catalog>
          )
          : <Empty action={{ text: buttons.goOrder, onClick: () => controls.go({ to: 'products', at: { page: 'order' } }, buttons.stockroom) }}>{words.noGoods}</Empty>}
      </div>
    </PageName>
  )
}

/** Una tessera: l'immagine, il nome, e il resto. Si clicca tutta con il nome, che apre la pagina del prodotto (SC-84); un pulsante suo sta davanti. */
const TILE = 'tile grid h-37.5 grid-cols-[104px_minmax(0,1fr)] gap-3.5 p-2.25 transition-shadow hover:shadow-[0_3px_0_var(--edge),inset_0_0_0_2px_#b9d3ea] low:h-33', INSIDE = 'flex min-w-0 flex-col justify-between py-1 pr-0.5', NAME = 'text-[21px] after:absolute after:inset-0'

/** Un prodotto da riordinare: quanti ne restano, il minimo, e quanti ne servono. Premendo finiscono nel carrello, e si resta qui: di solito ce n'è più d'uno. */
function ReorderTile({ goods: { product, stock: { have, min, max, space, module, crates } } }: { readonly goods: Short }) {
  const { controls, memory } = useShop(), from = usePageName(), [{ lines }, keep] = useMemory(memory, 'cart'), language = useLanguage(), { count } = format[language], { buttons, words } = useTexts(tablet).products
  const isInCart = (lines.find((line) => line.product === product)?.crates ?? 0) >= crates, units = crates * getGoods(product).crate
  return (
    <li data-money="loss" className={TILE}>
      <Picture tone="loss" className="h-full"><Cutout model={product} /></Picture>
      <div className={INSIDE}>
        <ShownName product={product} className={NAME} />
        <p className="flex items-center gap-3 leading-none"><FillBar value={have} of={space} marks={module ? [min, max] : undefined} className="flex-1" /><b className="strong text-[19px] leading-none text-loss tabular-nums">{count(have)}</b></p>
        <div className="flex items-center justify-between gap-2 whitespace-nowrap">
          <span className="min-w-0 truncate text-muted-foreground">{module ? words.minimumOf({ min }) : words.noModule}</span>
          <span className="relative z-1 -my-1 shrink-0">
            {isInCart
              ? <Button size="small" icon={ShoppingCart} onClick={() => controls.go({ to: 'products', at: { page: 'cart' } }, from)}>{words.cart}</Button>
              : <Button size="small" icon={Plus} label={`${buttons.orderUnits({ units })}: ${nameOf(product)[language]}`} onClick={() => keep({ lines: withAtLeast(memory.now().cart.lines, product, crates) })}>{buttons.orderUnits({ units })}</Button>}
          </span>
        </div>
      </div>
    </li>
  )
}

/** Un prodotto e dov'è ciò che non è in sala; sotto, la sua scorta fra minimo e massimo, o «Nessun modulo» (SC-224). */
function GoodsTile({ goods: { product, stockroom, dock, coming, stock } }: { readonly goods: StockroomGoods }) {
  const { controls } = useShop(), from = usePageName(), name = nameOf(product)[useLanguage()], { buttons, words } = useTexts(tablet).products
  return (
    <li className={TILE}>
      <Picture className="h-full"><Cutout model={product} /></Picture>
      <div className={INSIDE}>
        <ShownName product={product} className={NAME} />
        <p className="flex justify-between gap-2 pr-1.5"><Units of={stockroom} name={words.stock} /><Units of={dock} name={words.dock} /><Units of={coming} name={words.coming} /></p>
        {stock?.module && <FillBar value={stock.have} of={stock.space} marks={[stock.min, stock.max]} className="mb-1.25" />}
        {stock?.module === false && (
          <p className="-mb-1 flex items-center justify-between gap-2 font-semibold whitespace-nowrap text-warning">
            {words.noModule}
            <span className="relative z-1"><Button size="small" label={`${buttons.assignModule}: ${name}`} onClick={() => controls.go({ to: 'products', at: { page: 'racks', assign: product, modules: null } }, from)}>{buttons.assign}</Button></span>
          </p>
        )}
      </div>
    </li>
  )
}
function Units({ of, name }: { readonly of: number; readonly name: string }) {
  return (
    <span className="min-w-0 leading-[1.15] whitespace-nowrap">
      <span className={cn('block text-[26px] leading-[1.1] tabular-nums low:text-[23px] low:leading-[1.1]', of === 0 ? 'text-muted-foreground' : 'strong')}>{format[useLanguage()].count(of)}</span>
      <span className="text-muted-foreground">{name}</span>
    </span>
  )
}
