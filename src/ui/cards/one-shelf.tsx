'use client'

import { nameOf } from '@/catalog'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { ProductPage } from '@/shared/pages/product'
import { cards, format } from '@/text'
import { Cutout, Miniature } from '../game/miniature'
import { useOpenProduct } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { PriceTag } from '../parts/amount'
import { FillBar } from '../parts/fill-bar'
import { Photo, Picture, Shelf } from '../parts/picture'
import { Tile, TileButton } from '../parts/tile'
import { Fact } from './fact'

interface OneShelfProps {
  readonly page: FurniturePage
  /** La pagina del prodotto che c'è sopra: ne vengono il prezzo e quanti ce ne sono in magazzino. `null` se non c'è un prodotto. */
  readonly goods: ProductPage | null
}
/** Un arredo che tiene un prodotto solo (e-negozio): il prodotto sulla sua mensola con il prezzo, quanti pezzi ha, e quanti ce ne sono in magazzino e allo scarico. */
export function OneShelf({ page: { model, shelves: [{ product, label, units, holds }] }, goods }: OneShelfProps) {
  const { thing: { words }, shelves } = useTexts(cards), language = useLanguage(), { count, fullMoney } = format[language], open = useOpenProduct()
  if (!product) {
    return (
      <Tile className="grid grid-cols-[172px_minmax(0,1fr)] items-center gap-4 p-2">
        <Miniature model={model} className="h-26" />
        <b className="strong pr-2 text-[21px] leading-[1.15]">{shelves.words.noProduct}</b>
      </Tile>
    )
  }
  const after = label === product ? null : label ? shelves.words.then({ product: label }) : shelves.words.thenNothing, mine = goods?.product === product ? goods : null
  return (
    <>
      {/* si clicca tutto: immagine, nome e prezzo (SC-60). Essendo più spessa è più corta di tre punti: sotto finisce in riga con le due accanto */}
      <TileButton onClick={() => open(product)} className="col-span-3 row-span-2 mb-0.75 h-51.25 p-2 low:h-45.25">
        <Picture className="h-full">
          <Shelf />
          <Cutout model={product} className="absolute bottom-5.75 left-3 h-32 low:h-28 w-[calc(100%-24px)] bg-left-bottom" />
          <span className="absolute top-3.5 right-4 max-w-[56%] text-[22px] leading-[1.15]">
            <b className="strong block">{nameOf(product)[language]}</b>
            {after && <span className="block text-base leading-tight font-normal text-muted-foreground">{after}</span>}
          </span>
          {mine?.price && <PriceTag className="absolute right-3 bottom-1.25 text-xl leading-tight">{fullMoney(mine.price.price)}</PriceTag>}
        </Picture>
      </TileButton>
      {/* finito è uno zero rosso su fondo rosa: non serve una frase (SC-56) */}
      <Fact picture={<Cutout model={model} />} isMissing={units === 0} number={count(units)} words={shelves.words.outOf({ holds })}>{units > 0 && <FillBar value={units} of={holds} className="mt-1.5" />}</Fact>
      <Fact picture={<Photo of="stockroom" at="38% 50%" />} number={mine ? count(mine.stockroom) : ''} words={words.inStockroom} isTight={!!mine?.dock}>
        {/* con i colli ancora sul piazzale uno zero da solo sembrerebbe «non ne hai» */}
        {!!mine?.dock && <span className="block font-condensed whitespace-nowrap text-muted-foreground">{words.atDock({ units: mine.dock })}</span>}
      </Fact>
    </>
  )
}
