'use client'

import { CloudOff, Gauge, PiggyBank, RefreshCw, type LucideIcon } from 'lucide-react'
import { PAPER_BAGS } from '@/catalog'
import type { Named } from '@/shared/basics'
import type { Notice, NoticeCode } from '@/shared/notices'
import { Cutout } from '../game/miniature'
import { Icon } from '../parts/icon'
import { Photo, Picture, type PhotoName, type PictureTone } from '../parts/picture'

/** Un posto si riconosce dalla sua foto. */
const PLACES: Partial<Record<NoticeCode, { readonly of: PhotoName; readonly at?: string }>> = {
  'checkout.unserved': { of: 'line' }, 'shop.nothingToSell': { of: 'floor' }, 'stockroom.full': { of: 'crates', at: '30% 50%' }, 'truck.holding': { of: 'truck' }, 'delivery.arrived': { of: 'truck' },
}
/** Ciò che non si può fotografare ha un'icona grande. */
const SIGNS: Partial<Record<NoticeCode, LucideIcon>> = { 'save.failing': CloudOff, 'game.slow': Gauge, 'game.updated': RefreshCw }

/** Di che cosa parla un avviso: il prodotto, l'arredo, il posto. `className`: quanto è grande il riquadro. */
export function PictureOf({ notice: { code, about, data }, className }: { readonly notice: Notice; readonly className?: string }) {
  const place = PLACES[code], sign = SIGNS[code]
  if (place) return <Picture className={className}><Photo {...place} /></Picture>
  if (code === 'day.closed') {
    // in utile è verde, in perdita è rosso: accanto c'è la cifra con il suo segno
    const profit = Number(data.profit), tone: PictureTone = profit > 0 ? 'gain' : profit < 0 ? 'loss' : 'plain'
    return <Picture tone={tone} className={className}><span className={profit > 0 ? 'text-gain' : profit < 0 ? 'text-loss' : ''}><Icon of={PiggyBank} size={30} /></span></Picture>
  }
  if (sign) return <Picture className={className}><Icon of={sign} size={30} /></Picture>
  const model = code === 'checkout.bags' ? PAPER_BAGS : code === 'product.missing' ? about : isNamed(data.furniture) ? data.furniture.model : null
  return <Picture className={className}>{model !== null && <Cutout model={String(model)} />}</Picture>
}
const isNamed = (value: number | string | Named | undefined): value is Named => typeof value === 'object'
