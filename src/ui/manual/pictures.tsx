// Che cosa si vede accanto a ogni riga del manuale (SC-158): una cosa del catalogo o una foto del gioco; un'icona solo per ciò che non si può fotografare.
import { Bell, Brush, CirclePlay, Clock, Flag, Flower2, Hammer, Hand, Keyboard, ListOrdered, MonitorSmartphone, MousePointerClick, Move, PaintRoller, PiggyBank, ReceiptText, Rotate3d, Save, ScrollText, ShoppingBasket, SkipForward, SlidersHorizontal, Store, Tag, Undo2, UserRound, Users, Wallet, ZoomIn, type LucideIcon } from 'lucide-react'
import { PAPER_BAGS } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { Cutout } from '../game/miniature'
import { Icon } from '../parts/icon'
import { Photo, type PhotoName } from '../parts/picture'

type Shown = { readonly model: CatalogId } | { readonly crate: CatalogId } | { readonly photo: PhotoName; readonly at?: string } | { readonly icon: LucideIcon }
const model = (id: CatalogId): Shown => ({ model: id }), crate = (id: CatalogId): Shown => ({ crate: id }), photo = (name: PhotoName, at?: string): Shown => ({ photo: name, at }), icon = (of: LucideIcon): Shown => ({ icon: of })

const PICTURES: Readonly<Record<string, readonly Shown[]>> = {
  'first-steps': [model('checkout-compact'), model('wall-shelf-small'), crate('rice'), icon(CirclePlay), photo('owner'), model('penne'), model(PAPER_BAGS), photo('sign'), photo('line'), icon(PiggyBank)],
  buy: [model('gondola-small'), icon(Rotate3d), photo('truck'), photo('owner')],
  move: [icon(Move), icon(Tag), photo('line')],
  choose: [model('gondola-small'), model('wall-shelf-large'), model('fridge-double-door'), icon(Flower2)],
  windows: [model('structure-window'), model('structure-wall-with-large-window'), icon(Undo2), model('structure-door')],
  paint: [icon(PaintRoller), icon(Brush), photo('sign')],
  order: [crate('rice'), icon(Wallet), photo('truck'), photo('crates', '30% 50%')],
  shelf: [model('wall-shelf-large'), photo('owner'), model('wall-shelf-small'), model('fridge-double-door')],
  stockroom: [photo('crates', '30% 50%'), model('cold-storage-rack'), photo('owner'), model('storage-rack-small')],
  modules: [model('storage-rack-small'), crate('penne'), photo('crates', '30% 50%')],
  reorder: [photo('stockroom'), crate('rice'), icon(SlidersHorizontal)],
  milk: [model('fresh-milk'), crate('fresh-milk')],
  opening: [photo('sign'), model('checkout-compact'), icon(Clock), photo('line')],
  skip: [icon(SkipForward), photo('truck'), icon(ReceiptText)],
  prices: [model('fresh-milk'), icon(Tag), icon(PiggyBank)],
  account: [icon(PiggyBank), model('rice'), model('gondola-small'), photo('line', '60% 60%')],
  serve: [photo('line'), photo('owner'), model(PAPER_BAGS)],
  bags: [model(PAPER_BAGS), crate(PAPER_BAGS), photo('owner'), icon(Wallet)],
  customers: [photo('line'), model('penne'), icon(ShoppingBasket), icon(Bell)],
  baskets: [photo('basket'), model('basket-stand-small'), photo('cart'), photo('line', '60% 60%')],
  tasks: [icon(ListOrdered), icon(MousePointerClick), model('checkout-compact'), icon(Hand)],
  keys: [icon(CirclePlay), icon(Keyboard), photo('floor'), model('gondola-small')],
  outside: [icon(Store), photo('sign'), model('gondola-small')],
  sounds: [icon(ZoomIn), photo('line'), icon(SlidersHorizontal)],
  save: [icon(Save), icon(Flag), icon(Undo2)],
  computers: [icon(UserRound), icon(MonitorSmartphone), icon(Save)],
}

/** L'immagine della riga numero `line`, contando da zero. Una voce nuova senza immagini ne ha una sua, uguale per tutte: un riquadro vuoto sembrerebbe un guasto. */
export function PictureOf({ entry, line, small = false }: { readonly entry: string; readonly line: number; readonly small?: boolean }) {
  const shown = PICTURES[entry]?.[line] ?? icon(ScrollText)
  if ('photo' in shown) return <Photo of={shown.photo} at={shown.at} />
  if ('icon' in shown) return <Icon of={shown.icon} size={small ? 30 : 64} />
  return 'crate' in shown ? <Cutout model={shown.crate} crate /> : <Cutout model={shown.model} />
}

const SECTIONS: Readonly<Record<string, LucideIcon>> = { 'first-steps': Flag, buy: Hammer, order: ShoppingBasket, opening: ScrollText, prices: Wallet, serve: Users, tasks: Keyboard }
/** L'icona di un argomento, che si riconosce dalla sua prima voce: il nome cambia con la lingua. */
export const iconOf = (first: string): LucideIcon | undefined => SECTIONS[first]
