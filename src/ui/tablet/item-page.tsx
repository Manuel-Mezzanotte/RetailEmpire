'use client'

// La pagina di un arredo, prima di comprarlo (SC-75).
import { Flower2, Hammer } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { CARRIES, fits, getFurniture, getGoods, holds, isBuilt, nameOf, PAPER_BAGS, PRODUCTS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { FurnitureModel, ProductModel } from '@/shared/catalog'
import type { BuildPage, Quote } from '@/shared/pages/build'
import { format, furniture, sayReason, tablet, type Language } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Back, type WayBack } from '../parts/back'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Icon } from '../parts/icon'
import { Photo, Picture, type PhotoName, type PictureTone } from '../parts/picture'
import { Tile } from '../parts/tile'

/** L'arredo da cui torna chi usa la tastiera: nell'elenco riparte da lì, e non dalla prima tessera. Dopo un clic è `null`: non resta scelto niente (SC-167). */
export type LeftFrom = RefObject<CatalogId | null>

interface ItemPageProps {
  readonly model: CatalogId
  /** L'elenco che sta sotto: ci si torna riaprendo il tablet, quando non si sa più da dove si veniva. */
  readonly home: WayBack
  readonly leftFromRef: LeftFrom
}

/** A che cosa serve (SC-222), quanto contiene, quando arriva, quanto abbellisce il negozio (CL-34), dove va (CO-45): una tessera per cosa, con la sua figura. In fondo «Compra». */
export function ItemPage({ model, home, leftFromRef }: ItemPageProps) {
  const shop = useShop(), language = useLanguage(), page = usePage<BuildPage>(shop, { page: 'build', of: model }), entry = getFurniture(model), quote = page?.quote, box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { current } = box
    // mentre la pagina se ne va, il «‹» premuto con Invio ha ancora la tastiera; dopo un clic invece non ce l'ha nessuno
    return () => { leftFromRef.current = current?.contains(document.activeElement) ? model : null }
  }, [leftFromRef, model])
  return (
    <div ref={box} className="flex h-full flex-col gap-3.5 low:gap-2.5">
      <header className="flex shrink-0 items-center gap-3">
        <Back home={home} />
        <h2 className="strong truncate pl-1 text-[27px] leading-[1.1]">{nameOf(model)[language]}</h2>
        <span className="shrink-0 text-lg text-muted-foreground">{format[language].measures(entry.width, entry.depth)}</span>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,620px)] grid-rows-[minmax(0,1fr)] gap-4 pb-1.75 narrow:grid-cols-[minmax(0,1fr)_minmax(0,560px)] narrow:gap-3">
        <Tile className="p-2.5"><Miniature model={model} large className="h-full" /></Tile>
        <div className="flex min-h-0 flex-col gap-3.5 low:gap-2.5">
          <Tile className="shrink-0 px-6 pt-5 pb-5.75 text-[22px] leading-[1.3] font-semibold text-balance low:px-4 low:pt-2.75 low:pb-3.5 low:text-lg low:leading-[1.3]">{furniture[language][model]}</Tile>
          {/* se sono dispari l'ultima è larga come due */}
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3.5 *:last:odd:col-span-2 low:gap-2.5">{quote && factsOf(entry, quote, language)}</div>
          {quote && <Purchase quote={quote} onBuy={() => shop.controls.take(model, quote.price)} />}
        </div>
      </div>
    </div>
  )
}

interface FactProps {
  readonly picture: ReactNode
  readonly tone?: PictureTone
  readonly title: string
  readonly children: string
}
const Fact = ({ picture, tone, title, children }: FactProps) => (
  <Tile className="grid grid-rows-[minmax(0,1fr)_auto] gap-2.5 p-2.25 pb-3.5 text-lg leading-[1.15] low:grid-cols-[96px_minmax(0,1fr)] low:grid-rows-[minmax(0,1fr)] low:items-center low:p-1.75 low:pb-2.5 low:text-base low:leading-[1.15]">
    <Picture tone={tone} className="h-full min-h-0">{picture}</Picture>
    <p className="px-2 low:px-0"><b className="strong block text-[30px] leading-[1.05] tracking-[-0.02em] low:text-[23px]">{title}</b>{children}</p>
  </Tile>
)

/** Ciò che rende bello il negozio è una pianta. */
const PLANT = getFurniture('potted-ficus')
const PLACES = { sales: 'line', back: 'stockroom', backGround: 'stockroom', outside: 'sign', inside: 'floor', dockWall: 'crates' } as const satisfies Record<Quote['goes'], PhotoName>

function factsOf(model: FurnitureModel, { delivery, building, goes }: Quote, language: Language): ReactNode {
  const { words } = tablet[language].build, inside = contentsOf(model, language), { appeal } = model
  return (
    <>
      {inside && <Fact key="inside" {...inside} />}
      <Fact key="trip" picture={<Photo of="truck" />} title={delivery > 0 ? format[language].duration(delivery) : words.atOnce}>{delivery > 0 ? words.trip({ building }) : words.noTrip}</Fact>
      {appeal > 0 && <Fact key="appeal" tone="gain" picture={isBuilt(PLANT) ? <Cutout model={PLANT.id} /> : <span className="text-gain"><Icon of={Flower2} size={56} /></span>} title={words.appeal({ points: appeal })}>{words.nicer}</Fact>}
      <Fact key="goes" picture={<Photo of={PLACES[goes]} at={goes === 'outside' ? '30% 100%' : undefined} />} title={words.goes[goes]}>{words.there[goes]}</Fact>
    </>
  )
}

/** Prodotti che si riconoscono subito, per dire quanto ci sta: il primo che ci va. Se non ci va nessuno di loro, uno dei più richiesti. */
const KNOWN: readonly CatalogId[] = ['penne', 'fresh-milk', 'apples', 'frozen-pizza']
/** I primi dell'elenco davanti, tutti gli altri dopo. */
const fame = ({ id }: ProductModel): number => (KNOWN.includes(id) ? KNOWN.indexOf(id) : KNOWN.length)
const DEMAND = ['high', 'medium', 'low'] as const
const exampleFor = (model: FurnitureModel): ProductModel | undefined => PRODUCTS
  .filter((product) => isBuilt(product) && fits(model, product))
  .toSorted((a, b) => fame(a) - fame(b) || DEMAND.indexOf(a.demand) - DEMAND.indexOf(b.demand))[0]

/** Quanto contiene: «8 pezzi di latte fresco per ripiano». Una cassa ha solo le buste; cestini e carrelli dicono quanto porta chi li prende (CL-65). `null`: non tiene niente. */
function contentsOf(model: FurnitureModel, language: Language): FactProps | null {
  const { words } = tablet[language].build, { shelves, category, data: { lends } } = model, bags = getGoods(PAPER_BAGS)
  if (lends === 'basket') return { picture: <Photo of="basket" />, title: words.basket({ units: CARRIES.basket }), children: words.inBasket }
  if (lends === 'cart') return { picture: <Photo of="cart" />, title: words.cart, children: words.inCart }
  if (category === 'checkouts' && fits(model, bags)) return { picture: <Cutout model={PAPER_BAGS} />, title: words.bags({ units: shelves * holds(model, bags) }), children: words.forBags }
  const example = exampleFor(model)
  if (!example) return null
  return { picture: <Cutout model={example.id} />, title: words.pieces({ units: holds(model, example), product: example.id }), children: category === 'stockroom' ? words.perModule({ product: example.id }) : category === 'produce' ? words.perBin({ product: example.id, bins: shelves }) : words.perShelf({ product: example.id, shelves }) }
}

/** Il prezzo, che cosa resta dopo, e «Compra»; o quanto manca. Invio preme «Compra» (SC-165). */
function Purchase({ quote: { price, after, can: { buy } }, onBuy }: { readonly quote: Quote; readonly onBuy: () => void }) {
  const language = useLanguage(), { buttons, words } = useTexts(tablet).build, { money } = format[language]
  useKeys('panel', (event) => enterPresses(event, buy ? undefined : { text: buttons.buy, onClick: onBuy }))
  const below = !buy ? after !== null && words.after({ after }) : buy.code === 'money.short' ? words.missingAll(buy) : buy.code !== 'impossible' && sayReason(buy, language)
  return (
    <Tile className="flex shrink-0 items-center justify-between gap-5 pt-4 pr-4.5 pb-5 pl-6 low:pt-2.5 low:pr-3.5 low:pb-3.5 low:pl-4.5">
      <p className="text-lg leading-[1.2] font-semibold whitespace-nowrap text-muted-foreground"><b className={buy ? 'strong block text-[44px] leading-none tracking-[-0.03em] text-[#8295ad] low:text-[34px]' : 'strong block text-[44px] leading-none tracking-[-0.03em] text-foreground low:text-[34px]'}>{money(price)}</b>{below}</p>
      {!buy && <Button tone="main" size="large" icon={Hammer} className="min-h-17.5 px-11 text-[26px] low:min-h-13.5 low:text-[22px]" onClick={onBuy}>{buttons.buy}</Button>}
    </Tile>
  )
}
