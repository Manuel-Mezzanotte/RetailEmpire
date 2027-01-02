'use client'

import { cn } from 'cn'
import { Ban, ChevronDown, ChevronRight, Truck } from 'lucide-react'
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { getFurniture, getGoods, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { AssignPage, Suitable, Unfit } from '@/shared/pages/assign'
import type { Rack } from '@/shared/pages/stockroom'
import { cards, format, sayReason, tablet } from '@/text'
import { Cutout } from '../game/miniature'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { ProductTile, ShortName } from '../parts/product-tiles'
import { Scroller } from '../parts/scroller'
import { SearchField } from '../parts/search-field'
import { Tile, TileButton } from '../parts/tile'
import { groupName, groupOf } from '../tablet/products/groups'
import { isSearch, sounds } from '../tablet/search'
import { useChosenName } from './chosen-name'

interface AssignListProps {
  readonly page: AssignPage
  /** L'arredo da cui si viene: dice di che cosa si parla, «Burro, terzo ripiano a destra». */
  readonly from: Pick<Rack, 'model' | 'shelves'>
  /** Un prodotto è stato scelto: si torna alla scheda. */
  readonly onDone: () => void
}

/** «Che cosa ci metti?»: l'elenco prende il posto della scheda, diviso per reparto nell'ordine del catalogo, con la ricerca in cima (SC-61). Vale appena si sceglie, senza conferma (SC-06). */
export function AssignList({ page, from, onDone }: AssignListProps) {
  const { controls } = useShop(), language = useLanguage(), about = useChosenName(from, page.shelves), { shelves: { words: { noProduct } }, assign: { words } } = useTexts(cards), { products: { words: goods }, words: { nothing } } = useTexts(tablet), id = useId(), box = useRef<HTMLDivElement>(null), { free } = page.can
  const [search, setSearch] = useState('')
  const isFound = ({ product }: Suitable | Unfit): boolean => !isSearch(search) || sounds(search, nameOf(product)[language], groupName(groupOf(product), language))
  const fit = page.choices.filter(isFound), unfit = page.unfit.filter(isFound), groups = [...new Set(fit.map(({ product }) => groupOf(product)))]
  // chi legge ad alta voce sente di che cosa si parla, e Tab parte da qui
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const give = (product: CatalogId | null): void => {
    // il rifiuto si legge sopra ciò che si è cliccato; la scheda torna quando le regole hanno risposto: è già quella nuova
    const at = document.querySelector(`[data-product="${product ?? ''}"]`)
    if (at) controls.give({ do: 'shelf.assign', furniture: page.id, shelves: page.shelves, product }, at.getBoundingClientRect(), (done) => { if (done) onDone() })
  }
  const choiceOf = (choice: Suitable): ReactNode => <Choice key={choice.product} choice={choice} isNow={choice.product === page.label} onClick={() => give(choice.product)} />
  const unfitOf = (one: Unfit): ReactNode => <UnfitTile key={one.product} page={page} one={one} />
  return (
    <div ref={box} role="group" aria-labelledby={id} tabIndex={-1} className="-mb-1 flex flex-col gap-3 outline-none low:gap-2.25">
      <div className="pl-1.5">
        {/* con un ripiano solo non c'è niente da distinguere */}
        {from.shelves.length > 1 && <p className="pb-1 leading-tight text-muted-foreground">{about}</p>}
        <h3 id={id} className="strong text-[23px] leading-none">{words.question}</h3>
      </div>
      <SearchField label={goods.search} value={search} onChange={setSearch} className="w-full" />
      {/* scorre solo l'elenco, e la scheda è alta quanto può (`CardPlace`): cercando resta com'è. `--told` è la riga che dice quali ripiani */}
      <div className={cn('flex h-[calc(100vh-272px-var(--under)-var(--told))] [--under:0px] max-[1400px]:[--under:64px] low:h-[calc(100vh-256px-var(--under)-var(--told))]', from.shelves.length > 1 ? '[--told:26px]' : '[--told:0px]')}>
        {/* un'altra ricerca è un altro elenco: comincia dall'alto */}
        <Scroller key={search.trim()}>
          {isSearch(search) ? (
            <>
              {fit.length > 0 && <Row>{fit.map(choiceOf)}</Row>}
              {unfit.length > 0 && <><Title>{words.unfit}</Title><Row>{unfit.map(unfitOf)}</Row></>}
              {!fit.length && !unfit.length && <p className="grid h-40 place-items-center text-muted-foreground">{nothing}</p>}
            </>
          ) : (
            <>
              {groups.map((group) => <Fragment key={group}><Title>{groupName(group, language)}</Title><Row>{fit.filter(({ product }) => groupOf(product) === group).map(choiceOf)}</Row></Fragment>)}
              {free?.code !== 'impossible' && (
                <div data-product="" className="mt-4.5 grid">
                  <TileButton why={free && sayReason(free, language)} onClick={() => give(null)} className="flex h-10.5 items-center justify-center gap-2 rounded-[14px] px-3"><Icon of={Ban} size={18} /><span>{noProduct}</span></TileButton>
                </div>
              )}
              {unfit.length > 0 && <Closed name={words.unfit}><Row>{unfit.map(unfitOf)}</Row></Closed>}
            </>
          )}
        </Scroller>
      </div>
    </div>
  )
}

const Title = ({ children }: { readonly children: string }) => <h4 className="strong pt-0.5 pb-2.75 pl-1 text-[19px] leading-[1.2] not-first:pt-4.5">{children}</h4>
const Row = ({ children }: { readonly children: ReactNode }) => <ul className="grid grid-cols-3 gap-x-2.25 gap-y-2.75">{children}</ul>

interface ChoiceProps {
  readonly choice: Suitable
  readonly isNow: boolean
  readonly onClick: () => void
}
/**
 * Un prodotto che ci può stare, con quanti pezzi. Se il negozio ne ha già, o ne arrivano, e non hanno un ripiano, dice quanti sono. È sempre una
 * riga sola: trovato un ripiano a un prodotto, le tessere sotto restano dove sono.
 */
function Choice({ choice: { product, waiting, arriving, holds }, isNow, onClick }: ChoiceProps) {
  const { words } = useTexts(cards).assign, language = useLanguage(), { count } = format[language], name = nameOf(product)[language]
  const upTo = words.upTo({ holds }), homeless = waiting + arriving > 0 ? words.waiting({ units: waiting, arriving }) : null
  const note: ReactNode = waiting && arriving ? <span className="flex items-center justify-center gap-1 font-semibold text-warning">{words.have({ units: waiting })}<Truck size={17} aria-hidden />{count(arriving)}</span> : homeless ? <b className="font-semibold text-warning">{homeless}</b> : upTo
  return <li data-product={product} className="grid"><ProductTile picture={<Cutout model={product} />} name={name} note={note} chosen={isNow} label={[name, upTo, homeless].filter(Boolean).join(', ')} onClick={onClick} /></li>
}

/** Perché lì non ci può stare, in due parole (SC-61): dove va, se si sa. Il motivo per intero lo dice chi legge ad alta voce. */
function whyOf({ model }: Pick<AssignPage, 'model'>, { product, why }: Unfit): keyof Notes {
  const goods = getGoods(product), { category, keeps } = getFurniture(model), isProduce = ['dept-fruit', 'dept-vegetables'].includes(groupOf(product))
  if (why.code === 'shelf.tooBig' || why.code === 'shelf.tooTall') return 'tooBig'
  if (goods.keeps !== keeps && goods.keeps !== 'normal') return goods.keeps
  if (category === 'produce' && !isProduce) return 'shelf'
  if (isProduce && category !== 'produce') return 'bin'
  return goods.keeps === keeps ? 'elsewhere' : keeps === 'frozen' ? 'notFrozen' : 'notCold'
}
type Notes = typeof cards.it.assign.words.goes

/** Un prodotto che lì non può stare: si vede spento, con il perché. Non si clicca. */
function UnfitTile({ page, one }: { readonly page: AssignPage; readonly one: Unfit }) {
  const { words } = useTexts(cards).assign, language = useLanguage(), { product, why } = one
  return (
    <li>
      <Tile className="px-1.75 pt-1.75 pb-2.75 text-center text-base leading-[1.15]">
        <Picture className="mb-1.75 h-19 [&>*]:opacity-45"><Cutout model={product} /></Picture>
        <div className="-mx-1.25">
          <ShortName className="text-muted-foreground">{nameOf(product)[language]}</ShortName>
          <span aria-hidden className="block whitespace-nowrap text-warning">{words.goes[whyOf(page, one)]}</span>
          {why.code !== 'impossible' && <span className="sr-only">{sayReason(why, language)}</span>}
        </div>
      </Tile>
    </li>
  )
}

/** Chiuso, finché non lo si vuole sapere. */
function Closed({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  return (
    <div className="mt-4.5 flex flex-col gap-3">
      <button
        type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}
        className="flex min-h-8 cursor-pointer items-center gap-1 self-start rounded-lg pr-3 pl-1 font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <Icon of={isOpen ? ChevronDown : ChevronRight} />{name}
      </button>
      {isOpen && children}
    </div>
  )
}
