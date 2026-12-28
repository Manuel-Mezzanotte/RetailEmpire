'use client'

import { cn } from 'cn'
import { MapPin, Package, PaintRoller, Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { BUILT_PHASE, fits, getFurniture, getGoods, getStructure, holds, nameOf, PAPER_BAGS, PRODUCTS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel, ProductModel } from '@/shared/catalog'
import type { BuildItem, BuildPage, WallItem } from '@/shared/pages/build'
import type { Reason } from '@/shared/reasons'
import { COMPANY_TINTS, TINTS } from '@/shared/tints'
import { bars, format, furniture, sayReason, tablet, type Language } from '@/text'
import { Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { BUILD_CATEGORIES, useMemory, type BuildCategory } from '../memory'
import { Back, PageName, usePageName, type WayBack } from '../parts/back'
import { Button, leaveAfterClick } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Empty } from '../parts/empty'
import { Icon } from '../parts/icon'
import { Scroller } from '../parts/scroller'
import { SearchField } from '../parts/search-field'
import { Categories, CategoryButton } from './categories'
import { Box, Grid, GridPager, useGridPage } from './grid'
import { isSearch, sounds } from './search'

/** «Dipingi» è un riquadro come gli altri (SC-73), ma non si compra: è gratis (CO-112). */
type Item = BuildItem | WallItem | 'paint'
const keyOf = (item: Item): CatalogId => (item === 'paint' ? item : 'piece' in item ? item.piece : item.model)

/** «Costruisci»: a sinistra le categorie, a destra gli arredi in riquadri, a pagine. Cliccandone uno si apre la sua pagina (SC-75). */
export function BuildSection() {
  const shop = useShop(), [{ category, search, of }, keep] = useMemory(shop.memory, 'build'), page = usePage<BuildPage>(shop, { page: 'build' })
  // come si chiama l'elenco che si sta guardando: chi apre un arredo lo ritrova accanto al «‹»
  const { sections } = useTexts(bars), { words } = useTexts(tablet).build, list = isSearch(search) ? sections.buttons.build : words[category]
  if (of) return <ItemPage model={of} home={{ name: list, go: () => keep({ of: null }) }} />
  return <PageName value={list}><ItemList page={page} /></PageName>
}

function ItemList({ page }: { readonly page: BuildPage | null | undefined }) {
  const { controls, memory, company } = useShop(), from = usePageName(), [{ category, search, first }, keep] = useMemory(memory, 'build'), language = useLanguage(), { build: { words }, words: { nothing } } = useTexts(tablet)
  const { words: paint } = useTexts(bars).paint, nameIn = (item: Item): string => (item === 'paint' ? `${paint.name} ${words.surfaces}` : nameOf(keyOf(item))[language])
  // «Tutto» sono gli arredi; i pezzi di muro stanno in «Strutture», e si trovano anche cercandoli
  const items: readonly Item[] = [...(page?.items ?? []), ...(page?.walls ?? []), ...(page?.walls.length ? ['paint' as const] : [])]
  const isIn = (id: BuildCategory) => (item: Item): boolean => (item === 'paint' || 'piece' in item ? id === 'structures' : id === 'all' || getFurniture(item.model).category === id)
  const listOf = (item: Item): string => words[BUILD_CATEGORIES.find((id) => isIn(id)(item)) ?? 'all']
  const found = items.filter(isSearch(search) ? (item) => sounds(search, nameIn(item), listOf(item)) : isIn(category)), grid = useGridPage(found.length, first), shown = found.slice(grid.from, grid.to)
  return (
    <div className="flex h-full">
      <Categories label={words.categories}>
        {/* una categoria compare quando contiene qualcosa (SC-73) */}
        {(['all', ...BUILD_CATEGORIES.filter((id) => items.some(isIn(id)))] as const).map((id) => (
          <CategoryButton key={id} chosen={!isSearch(search) && category === id} onClick={() => keep({ category: id, search: '', first: 0 })}>{words[id]}</CategoryButton>
        ))}
      </Categories>
      <div className="flex min-w-0 flex-1 flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-4">
          <Back />
          <SearchField label={words.search} value={search} onChange={(value) => keep({ search: value, first: 0 })} />
          {page && <p className="ml-auto text-muted-foreground">{words.items({ items: found.length })}</p>}
          <GridPager grid={grid} onFirst={(next) => keep({ first: next })} />
        </header>
        {page && !found.length && <Empty>{nothing}</Empty>}
        {found.length > 0 && <Grid grid={grid} count={shown.length}>{shown.map((item) => item === 'paint' ? <PaintBox key={item} onPaint={() => controls.paint([], company.main, from)} />
          : 'piece' in item ? <WallBox key={item.piece} item={item} />
          : <ItemBox key={item.model} item={item} onOpen={() => controls.go({ to: 'build', at: { of: item.model } }, from)} />)}</Grid>}
      </div>
    </div>
  )
}

/** Il riquadro di un arredo (SC-74). Cliccandolo si apre la sua pagina; «Compra» invece lo mette subito in mano (CO-40). */
function ItemBox({ item, onOpen }: { readonly item: BuildItem; readonly onOpen: () => void }) {
  const { controls } = useShop(), language = useLanguage(), { width, depth, category, shelves } = getFurniture(item.model), { money, measures } = format[language], { words } = useTexts(tablet).build
  return (
    <Box
      picture={<Miniature model={item.model} />}
      foot={<><span className="text-lg font-semibold">{money(item.price)}</span><Buy item={item} onBuy={() => controls.take(item.model, item.price)} /></>}
    >
      <button
        type="button"
        // tutto il riquadro si clicca, ma il nome resta un pulsante solo per chi usa Tab
        className="cursor-pointer text-left font-semibold text-balance after:absolute after:inset-0 after:rounded-2xl"
        onClick={(event) => {
          leaveAfterClick(event)
          onOpen()
        }}
      >
        {nameOf(item.model)[language]}
      </button>
      {/* quanti prodotti tiene, prima di comprarlo: uno per ripiano (ME-13). Sul ripiano di una cassa ci sono solo le buste */}
      <p className="text-sm text-muted-foreground">{measures(width, depth)}{shelves > 0 && category !== 'checkouts' && ` · ${words.products({ products: shelves })}`}</p>
    </Box>
  )
}

/** Il riquadro di un pezzo di muro: non ha una pagina, e cliccandolo lo si ha in mano, con la barra dei muri (SC-44). Anche con pochi soldi: di ciò che copre ne torna la metà. */
function WallBox({ item: { piece, price, can } }: { readonly item: WallItem }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(tablet).build, { free } = useTexts(bars).placing.words, place = (): void => controls.buildWall(piece, price)
  return (
    <Box
      picture={<Miniature model={piece} />}
      foot={<><span className={cn('text-lg font-semibold', can.buy && 'text-urgent')}>{price === 0 ? free : format[language].money(price)}</span><span className="relative z-1"><Button onClick={place}>{buttons.place}</Button></span></>}
    >
      <p className="font-semibold text-balance">{nameOf(piece)[language]}</p>
      <p className="text-sm text-muted-foreground">{words.cells({ cells: getStructure(piece).width ?? 1 })}</p>
    </Box>
  )
}

/** «Dipingi», con il suo pennello al posto della miniatura (SC-51). */
function PaintBox({ onPaint }: { readonly onPaint: () => void }) {
  const { words } = useTexts(tablet).build, { free } = useTexts(bars).placing.words, { name } = useTexts(bars).paint.words
  return (
    <Box
      picture={<div className="grid place-items-center rounded-xl bg-muted text-primary"><Icon of={PaintRoller} size={56} /></div>}
      foot={<><span className="text-lg font-semibold">{free}</span><span className="relative z-1"><Button onClick={onPaint}>{name}</Button></span></>}
    >
      <p className="font-semibold text-balance">{words.surfaces}</p>
      <p className="text-sm text-muted-foreground">{words.tints({ tints: TINTS.length - COMPANY_TINTS.length + 2 })}</p>
    </Box>
  )
}

/** «Compra», o al suo posto quanto manca (SO-65). */
function Buy({ item, onBuy }: { readonly item: Pick<BuildItem, 'can'>; readonly onBuy: () => void }) {
  const { buttons } = useTexts(tablet).build, language = useLanguage(), why = item.can.buy
  if (why) return why.code !== 'impossible' && <Missing why={why} language={language} />
  return <span className="relative z-1"><Button onClick={onBuy}>{buttons.buy}</Button></span>
}
function Missing({ why, language }: { readonly why: Exclude<Reason, { code: 'impossible' }>; readonly language: Language }) {
  return <span className="text-sm text-urgent">{sayReason(why, language)}</span>
}

interface ItemPageProps {
  readonly model: CatalogId
  /** L'elenco che sta sotto: ci si torna riaprendo il tablet, quando non si sa più da dove si veniva. */
  readonly home: WayBack
}

/** La pagina di un arredo, prima di comprarlo (SC-75): a che cosa serve, quanto contiene, dove va, quando arriva. */
function ItemPage({ model, home }: ItemPageProps) {
  const shop = useShop(), language = useLanguage(), page = usePage<BuildPage>(shop, { page: 'build', of: model }), entry = getFurniture(model)
  const { money, measures } = format[language], { placing } = useTexts(bars), quote = page?.quote, inside = contentsOf(entry, language)
  const buy = (): void => { if (quote) shop.controls.take(model, quote.price) }
  // Invio preme il pulsante principale (SC-165)
  useKeys('panel', (event) => enterPresses(event, quote && !quote.can.buy ? { text: '', onClick: buy } : undefined))
  return (
    <div className="flex h-full flex-col p-4">
      <Back home={home} className="mb-3 self-start" />
      <div className="flex min-h-0 flex-1 gap-6">
        <Miniature model={model} large className="h-full max-h-96 w-2/5 shrink-0 self-start" />
        <div className="flex min-w-0 flex-1 flex-col">
          <Scroller>
            <h2 className="text-2xl font-semibold text-balance">{nameOf(model)[language]}</h2>
            <p className="mt-0.5 text-muted-foreground">{measures(entry.width, entry.depth)}</p>
            <p className="mt-3 max-w-prose text-lg">{furniture[language][model]}</p>
            <ul className="mt-5 flex flex-col gap-3">
              {inside && <Fact icon={Package}>{inside}</Fact>}
              {quote && <Fact icon={MapPin}>{sayReason({ code: 'place.wrongRoom', needs: quote.goes }, language)}</Fact>}
              {quote && <Fact icon={Truck}>{quote.delivery > 0 ? placing.words.arrives(quote) : placing.words.atOnce}</Fact>}
            </ul>
          </Scroller>
          {quote && (
            <footer className="mt-4 flex shrink-0 items-center justify-end gap-5 border-t border-border pt-4">
              <span className="text-lg font-semibold">{quote.after === null ? money(quote.price) : placing.words.price({ price: quote.price, after: quote.after })}</span>
              <Buy item={quote} onBuy={buy} />
            </footer>
          )}
        </div>
      </div>
    </div>
  )
}

function Fact({ icon, children }: { readonly icon: typeof Package; readonly children: ReactNode }) {
  return <li className="flex items-center gap-3"><span className="text-primary"><Icon of={icon} size={22} /></span>{children}</li>
}

/** Quanto contiene, con un prodotto che ci va, fra quelli più richiesti: «10 ripiani · Uova 8 l'uno». Una cassa ha solo le buste. */
function contentsOf(model: FurnitureModel, language: Language): string | null {
  const { words } = tablet[language].build, { shelves, category } = model, bags = getGoods(PAPER_BAGS)
  if (category === 'checkouts' && fits(model, bags)) return words.bags({ units: shelves * holds(model, bags) })
  const example = PRODUCTS.filter((product) => product.phase <= BUILT_PHASE && fits(model, product)).toSorted(byDemand)[0]
  if (!example) return null
  const amount = { product: example.id, units: holds(model, example) }
  if (category === 'stockroom') return words.modules({ shelves, ...amount })
  return shelves === 1 ? words.shelf(amount) : words.shelves({ shelves, ...amount })
}
const DEMAND = ['high', 'medium', 'low'] as const
const byDemand = (a: ProductModel, b: ProductModel): number => DEMAND.indexOf(a.demand) - DEMAND.indexOf(b.demand)
