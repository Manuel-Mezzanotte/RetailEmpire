'use client'

import { cn } from 'cn'
import { ChevronRight, Frown, Hand, Hourglass, Meh, MessageCircle, Smile, type LucideIcon } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { nameOf, PAPER_BAGS } from '@/catalog'
import type { PerMille } from '@/shared/basics'
import { tall } from '@/shared/dress'
import type { CustomerPage, Doing, ListItem, Thinking, Visit, Went } from '@/shared/pages/customer'
import type { Thought as Said } from '@/shared/visitors'
import { format, sayArticle, sayDoing, sayThought, sayVisitor, visit as texts } from '@/text'
import { CarrierPhoto } from '../game/carrier-photo'
import { Cutout } from '../game/miniature'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { goalOf } from '../notices/goal'
import { usePageName } from '../parts/back'
import { FillBar } from '../parts/fill-bar'
import { Icon } from '../parts/icon'
import { Photo, Picture } from '../parts/picture'
import { Scroller } from '../parts/scroller'
import { Tile, TileButton } from '../parts/tile'
import { Frame } from './frame'
import { FullName, LONG } from './full-name'
import { Shopper } from './shopper'

interface VisitCardProps {
  readonly page: Pick<CustomerPage, 'id' | 'look' | 'person' | 'total'>
  readonly visit: Visit
}

/** La scheda di un cliente mentre fa la spesa (SC-65, CL-129): chi è, che cosa fa, quanto ha preso e com'è andata la sua lista. Scorre solo la lista. */
export function VisitCard({ page: { id, look, person, total }, visit }: VisitCardProps) {
  const { words } = useTexts(texts), language = useLanguage(), [isThinking, setThinking] = useState(false), { thoughts } = visit, { name } = visit
  const close = (): void => setThinking(false)
  if (isThinking && thoughts.length) {
    return (
      <Frame of={{ person: id }} name={name} about={words.thoughts} back={{ name, go: close }} still>
        <Scroller className="-mr-2 flex-initial pr-2 [scrollbar-gutter:auto]"><ul className="flex flex-col gap-3">{thoughts.map((one) => <Thought key={`${one.at} ${one.thought.is}`} one={one} />)}</ul></Scroller>
      </Frame>
    )
  }
  return (
    <Frame of={{ person: id }} name={name} about={sayVisitor(visit, language)} still>
      <Tile className="grid shrink-0 grid-cols-[132px_minmax(0,1fr)] items-center gap-4 p-2 pr-4">
        <Group look={look} person={person} companions={visit.companions} />
        <div className="grid gap-2.75 low:gap-1.5">
          {visit.satisfaction !== null && <Mood icon={faceOf(visit.satisfaction)} label={words.satisfaction} value={visit.satisfaction} />}
          {visit.patience !== null && <Mood icon={Hourglass} label={words.patience} value={visit.patience} />}
          <Now visit={visit} isAlone={visit.satisfaction === null && visit.patience === null} />
        </div>
      </Tile>
      {thoughts.length > 0 && <LastThought thoughts={thoughts} onOpen={() => setThinking(true)} />}
      <Numbers visit={visit} total={total} />
      <List visit={visit} />
    </Frame>
  )
}

/** Dove stanno chi si è cliccato e chi è venuto con lui, secondo quanti sono questi: il centro di ognuno, da sinistra. In quattro si stringono. */
const PLACES = [
  ['left-1/2'],
  ['left-[62%]', 'left-[28%]'],
  ['left-1/2', 'left-[17%]', 'left-[84%]'],
  ['left-[41%]', 'left-[14%]', 'left-[67%]', 'left-[88%]'],
] as const
/** Chi si è cliccato, e dietro di lui, da una parte e dall'altra, chi è venuto con lui: tutti, fino a quattro persone. Un bambino sta davanti: dietro non si vedrebbe. */
function Group({ look, person, companions }: Pick<CustomerPage, 'look' | 'person'> & { readonly companions: number }) {
  const others = Math.min(companions, PLACES.length - 1), places = PLACES[others]
  // in quattro sono un po' più piccoli, così ci stanno anche nel riquadro più alto: nella finestra piccola è già della misura giusta
  const height = others === 0 ? '108%' : others < 3 ? '98%' : 'min(98%, 108px)'
  return (
    <Picture className="h-33 low:h-27">
      {Array.from({ length: others }, (_, one) => {
        const member = one + 1, isSmall = person && tall(person, member) < SMALL
        return <Shopper key={member} look={look} person={person} member={member} height={height} className={cn('bottom-0 -translate-x-1/2', places[member], isSmall && 'z-1')} />
      })}
      <Shopper look={look} person={person} height={height} className={cn('bottom-0 -translate-x-1/2', places[0])} />
    </Picture>
  )
}
/** Sotto questa altezza, su mille, è un bambino. */
const SMALL = 800

/** La cassa che si vede dove si parla di casse: quella con cui si comincia, nei colori del negozio. */
const CHECKOUT = 'checkout-compact'
/** Da quanto, su mille, una barra è verde, e da quanto arancio. */
const WELL = 600, SO = 300
const faceOf = (value: PerMille): LucideIcon => (value >= WELL ? Smile : value >= SO ? Meh : Frown)
/** La soddisfazione, o la pazienza: l'icona e la barra, senza numero. */
function Mood({ icon, label, value }: { readonly icon: LucideIcon; readonly label: string; readonly value: PerMille }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value / 10)} aria-valuemin={0} aria-valuemax={100} className="flex items-center gap-2.5">
      <Icon of={icon} size={24} /><FillBar value={value} of={1000} tone={value >= WELL ? 'well' : value >= SO ? 'so' : 'badly'} className="h-3.75 flex-1" />
    </div>
  )
}

/** La cosa che si vede accanto a ciò che fa. */
function sceneOf(doing: Doing): ReactNode {
  switch (doing.is) {
    case 'seeking': return <Cutout model={doing.product} />
    case 'browsing': return <Photo of="shelf" />
    case 'toCheckout': case 'inLine': case 'paying': return <Cutout model={CHECKOUT} />
    default: return <Photo of="door" />
  }
}
/** Che cosa sta facendo: «Cerca: Latte fresco», «In fila da 16 minuti». Senza le due barre sopra ha tutto il posto per sé, e si vede più in grande. */
function Now({ visit, isAlone }: { readonly visit: Visit; readonly isAlone: boolean }) {
  const { small, strong } = sayDoing(visit, useLanguage()), { doing } = visit, size = isAlone ? 'text-[21px] leading-[1.15]' : 'text-[19px] leading-[1.15]'
  return (
    <div className="flex items-center gap-2.75 leading-[1.2]">
      <Picture className={cn('shrink-0', isAlone ? 'h-22 w-21 low:h-20 low:w-19' : 'h-12 w-13.5')}>{sceneOf(doing)}</Picture>
      <p className="min-w-0">
        {small && <span className="block text-muted-foreground">{small}</span>}
        {doing.is === 'seeking' ? <FullName product={doing.product} className={size} /> : <b className={cn('strong block text-balance', size)}>{strong}</b>}
      </p>
    </div>
  )
}

/** L'ultimo pensiero, in un fumetto. Se ce ne sono altri si preme, e si leggono tutti (CL-130). */
function LastThought({ thoughts, onOpen }: { readonly thoughts: readonly Thinking[]; readonly onOpen: () => void }) {
  const { words } = useTexts(texts), said = sayThought(thoughts[0].thought, useLanguage()), look = 'flex min-h-11 shrink-0 items-center gap-2.5 rounded-[15px] px-3.5 py-1 text-[17px] leading-tight'
  const inside = (
    <>
      <span aria-hidden className="absolute -top-2.25 left-15 border-10 border-t-0 border-transparent border-b-white" />
      <span className="text-muted-foreground"><Icon of={MessageCircle} size={22} /></span><b className="strong">{said}</b>
    </>
  )
  if (thoughts.length === 1) return <Tile className={look}>{inside}</Tile>
  return <TileButton label={`${words.thoughts}: ${said}`} onClick={onOpen} className={cn(look, '[--thick:5px]')}>{inside}<span className="ml-auto"><Icon of={ChevronRight} size={22} bold /></span></TileButton>
}

/** Ciò di cui parla un pensiero che non ha un prodotto. */
const ABOUT: Readonly<Record<Exclude<Said['is'], 'goodPrices' | 'tooDear' | 'notFound'>, ReactNode>> = {
  nothingSold: <Photo of="shelf" />, longQueue: <Photo of="line" />, noBags: <Cutout model={PAPER_BAGS} />, foundAll: <Cutout model={CHECKOUT} />,
  wantsBasket: <CarrierPhoto of="basket" />, wantsCart: <CarrierPhoto of="cart" />, noPlants: <Photo of="floor" />, noParking: <Photo of="door" />,
}
/** Un pensiero con la sua immagine e la sua ora; se parla di qualcosa del negozio, premuto ci porta. */
function Thought({ one: { at, thought, goTo } }: { readonly one: Thinking }) {
  const { controls } = useShop(), from = usePageName(), language = useLanguage(), goal = goalOf(goTo)
  const inside = (
    <>
      <Picture className="h-13.5">{'product' in thought ? <Cutout model={thought.product} /> : ABOUT[thought.is]}</Picture>
      <b className="strong text-[17px] leading-[1.18]">{sayThought(thought, language)}</b>
      <span className="font-normal text-muted-foreground">{format[language].hour(at)}</span>
      {goal ? <Icon of={ChevronRight} size={22} bold /> : <i />}
    </>
  )
  const look = 'grid w-full grid-cols-[62px_minmax(0,1fr)_auto_22px] items-center gap-3 p-2 pr-3.5 pb-2.75'
  return <li>{goal ? <TileButton onClick={() => controls.go(goal, from)} className={look}>{inside}</TileButton> : <Tile className={look}>{inside}</Tile>}</li>
}

/** Quanto ha preso, e con che cosa lo porta; quanti articoli della lista ha trovato; quanto può spendere oggi. */
function Numbers({ visit: { carrier, found, wanted, budget }, total }: { readonly visit: Visit; readonly total: number }) {
  const { words } = useTexts(texts), { fullMoney, money } = format[useLanguage()]
  const numbers: readonly (readonly [name: string, value: string])[] = [[words.holds[carrier], fullMoney(total)], [words.found, words.foundOf({ found, wanted })], [words.budget, money(budget)]]
  return (
    <Tile className="flex shrink-0 items-center justify-between py-2 pr-4 pb-2.5 pl-2.5 leading-[1.15] whitespace-nowrap">
      {numbers.map(([name, value], index) => (
        <Fragment key={name}>
          {index > 0 && <i aria-hidden className="h-10 w-0.5 rounded-full bg-rim" />}
          <span className="flex items-center gap-2.25">
            {index === 0 && (carrier === 'hand' ? <Icon of={Hand} size={30} /> : <span className="relative -my-1 h-13 w-11.5"><CarrierPhoto of={carrier} /></span>)}
            <span><span className="block text-muted-foreground">{name}</span><b className="strong block text-[22px] leading-[1.15] tracking-[-0.02em]">{value}</b></span>
          </span>
        </Fragment>
      ))}
    </Tile>
  )
}

/** In cima ciò che non è andato bene, poi ciò che deve ancora prendere, ciò che ha preso, e in fondo ciò che non cerca. */
const ORDER: readonly Went[] = ['missing', 'price', 'similar', 'toTake', 'taken', 'without', 'notTaken', 'noRoom']
const placeOf = ({ went, extra }: ListItem): number => (extra ? ORDER.indexOf('without') + 0.5 : ORDER.indexOf(went))
/** La lista, com'è andata finora. Ciò che sta cercando adesso si legge già più su, e qui non si ripete. */
function List({ visit: { list, doing } }: { readonly visit: Visit }) {
  const { words } = useTexts(texts), sought = doing.is === 'seeking' ? list.find(({ product, went }) => product === doing.product && went === 'toTake') : undefined
  const shown = list.filter((item) => item !== sought).toSorted((one, other) => placeOf(one) - placeOf(other))
  if (!shown.length) return null
  return (
    <Scroller className="-mt-1 flex-initial pt-1">
      <ul aria-label={words.list} className="grid grid-cols-3 gap-x-2.25 gap-y-2.5">{shown.map((item) => <Article key={`${item.product} ${item.extra ?? ''}`} item={item} />)}</ul>
    </Scroller>
  )
}

/** Un articolo della lista: quanti pezzi ne vuole, o «1 su 8» se ne ha presi di meno, e sotto quanto gli costa o che cosa è successo. Ciò che manca, o costa troppo, si preme: porta dove si sistema (CL-131). */
function Article({ item }: { readonly item: ListItem }) {
  const { controls } = useShop(), from = usePageName(), language = useLanguage(), { words } = useTexts(texts), { product, units, took, went } = item
  const isLost = went === 'missing' || went === 'price', isOpen = went === 'toTake' || went === 'noRoom' || went === 'notTaken', name = nameOf(product)[language], said = sayArticle(item, language)
  // «1 su 8» è largo: la figura si sposta un po', e non ci finisce sotto
  const look = 'p-1.75 pb-2.5 text-center leading-[1.2] low:pb-2', long = name.length > LONG && 'text-base leading-[1.275] tracking-[-0.03em]', top = (
    <>
      <Picture tone={isLost ? 'loss' : 'plain'} className={cn('mb-1.75 h-18.5 low:h-15', isOpen && 'bg-transparent *:opacity-50', took !== undefined && '*:-translate-x-3.5')}><Cutout model={product} /></Picture>
      <b className={cn('strong absolute top-1.25 right-1.25 grid h-6.75 min-w-6.75 place-items-center rounded-[9px] px-1.5 whitespace-nowrap', isLost ? 'bg-loss text-white' : isOpen ? 'bg-[#8fa6b7] text-foreground' : 'bg-foreground text-white')}>{took === undefined ? format[language].count(units) : words.foundOf({ found: took, wanted: units })}</b>
    </>
  )
  if (isLost) {
    return (
      <li className="grid">
        <TileButton onClick={() => controls.go({ to: 'products', at: { page: went === 'price' ? 'prices' : { of: product }, ...(went === 'price' && { price: product }) } }, from)} className={cn(look, 'content-start [--edge:var(--color-loss-edge)] [--thick:5px]', 'grid')}>
          {top}<b className={cn('strong -mx-1 text-[17px] leading-[1.2]', long && ['font-condensed', long])}>{name}</b><b className="strong text-loss">{said}</b>
        </TileButton>
      </li>
    )
  }
  return (
    <li className={cn('tile', look, isOpen && 'bg-transparent text-muted-foreground shadow-[inset_0_0_0_3px_#a9bfce]')}>
      {top}<FullName product={product} className={cn('-mx-1 justify-center text-center text-[17px] leading-[1.2]', long)} /><span className="block">{said}</span>
    </li>
  )
}
