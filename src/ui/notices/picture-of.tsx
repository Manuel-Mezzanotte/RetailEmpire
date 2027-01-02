'use client'

import { CloudOff, Gauge, Package, PiggyBank, RefreshCw, ShoppingBag, Store, type LucideIcon } from 'lucide-react'
import { PAPER_BAGS } from '@/catalog'
import type { Named } from '@/shared/basics'
import type { Notice, NoticeCode } from '@/shared/notices'
import { Cutout } from '../game/miniature'
import { Icon } from '../parts/icon'
import { Photo, Picture, type PhotoName, type PictureTone } from '../parts/picture'

/** Un posto si riconosce dalla sua foto. */
const PLACES: Partial<Record<NoticeCode, { readonly of: PhotoName; readonly at?: string }>> = {
  'checkout.unserved': { of: 'line' }, 'stockroom.full': { of: 'crates', at: '30% 50%' }, 'truck.holding': { of: 'truck' }, 'delivery.arrived': { of: 'truck' },
}
/** Dove non c'è niente in vendita si vede uno scaffale vuoto: il più piccolo, che nel catalogo è così. */
const EMPTY_SHELF = 'wall-shelf-small'
/** Ciò che non si può fotografare ha un'icona grande. */
const SIGNS: Partial<Record<NoticeCode, LucideIcon>> = { 'save.failing': CloudOff, 'game.slow': Gauge, 'game.updated': RefreshCw }

/** Di che cosa parla un avviso: il prodotto, l'arredo, il posto. `className`: quanto è grande il riquadro. */
export function PictureOf({ notice: { code, about, data }, className }: { readonly notice: Notice; readonly className?: string }) {
  const place = PLACES[code], sign = SIGNS[code]
  if (place) return <Picture className={className}><Photo {...place} /></Picture>
  if (code === 'day.closed') {
    // verde se i soldi sono cresciuti, rosso se sono calati: accanto c'è la cifra con il suo segno
    const money = Number(data.money), tone: PictureTone = money > 0 ? 'gain' : money < 0 ? 'loss' : 'plain'
    return <Picture tone={tone} className={className}><span className={money > 0 ? 'text-gain' : money < 0 ? 'text-loss' : ''}><Icon of={PiggyBank} size={30} /></span></Picture>
  }
  if (sign) return <Picture className={className}><Icon of={sign} size={30} /></Picture>
  // chi è uscito a mani vuote cercava un prodotto: si vede quello
  const isGoods = code === 'product.missing' || code === 'customers.foundNothing'
  const model = code === 'checkout.bags' ? PAPER_BAGS : isGoods ? about ?? data.product : code === 'shop.nothingToSell' ? EMPTY_SHELF : isNamed(data.furniture) ? data.furniture.model : null
  const waiting = <Waiting of={isGoods ? Package : code === 'checkout.bags' ? ShoppingBag : Store} />
  return <Picture className={className}>{model === null ? waiting : <Cutout model={String(model)} instead={waiting} />}</Picture>
}
/** La prima volta che si apre la campana le miniature sono ancora da disegnare: finché non arrivano c'è un'icona. Quelle già pronte arrivano prima di lei. */
const Waiting = ({ of }: { readonly of: LucideIcon }) => <span className="opacity-60 transition-opacity delay-150 duration-200 starting:opacity-0"><Icon of={of} size={28} /></span>
const isNamed = (value: number | string | Named | undefined): value is Named => typeof value === 'object'
