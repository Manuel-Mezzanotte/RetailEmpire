'use client'

import { cn } from 'cn'
import { BrickWall, Package, ShoppingBag, Store, type LucideIcon } from 'lucide-react'
import { createContext, use, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { FURNITURE, PAPER_BAGS, STRUCTURE } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'
import { Picture, type PictureTone } from '../parts/picture'
import { report } from '../report'
import { cutOut, type CutOut } from './cut-out'
import { ShopContext, type ShownShop } from './shop'

/** Chi disegna le miniature, e in che colori. In una partita sono quelli del negozio aperto; altrove, come nella pagina dei mattoni, li dà chi le mostra. */
export const PicturesFrom = createContext<Pick<ShownShop, 'studio' | 'company'> | null>(null)

interface CutoutProps {
  readonly model: CatalogId
  /** Il collo chiuso di quel prodotto, con la sua etichetta, al posto della confezione: com'è allo scarico. */
  readonly crate?: boolean
  /** Più nitida, per quando è alta più di 250. */
  readonly large?: true
  /** Dove sta e quanto è alta, `absolute bottom-6 left-3 h-32`: la larghezza viene da sé. Senza, riempie il suo `Picture`. */
  readonly className?: string
  /** Che cosa si vede finché l'immagine non arriva, dove l'icona di sempre non è quella giusta. */
  readonly instead?: ReactNode
}

/** Gli spaghetti sono un pacco lungo e sdraiato: in un riquadro si mettono in piedi, un po' storti, se no non si vedrebbero. */
const TILTED: readonly CatalogId[] = ['spaghetti']
const ANGLE = -68
/** Quanta parte del riquadro occupa un'immagine. */
const MOST = 0.88

/** Quanto è larga perché, dritta o girata, stia nel riquadro. */
function widthIn(ratio: number, tilted: boolean): string {
  const turn = tilted ? (Math.abs(ANGLE) * Math.PI) / 180 : 0, across = Math.cos(turn) + Math.sin(turn) / ratio, down = Math.sin(turn) + Math.cos(turn) / ratio
  return `min(${((100 * MOST) / across).toFixed(1)}cqw, ${((100 * MOST) / down).toFixed(1)}cqh)`
}

const isFurniture: ReadonlySet<CatalogId> = new Set(FURNITURE.map(({ id }) => id)), isWall: ReadonlySet<CatalogId> = new Set(STRUCTURE.map(({ id }) => id))
/** L'icona di ciò che si aspetta. Un collo e una confezione hanno il pacco. */
const iconOf = (model: CatalogId, crate: boolean): LucideIcon => (isWall.has(model) ? BrickWall : isFurniture.has(model) ? Store : model === PAPER_BAGS && !crate ? ShoppingBag : Package)
/** Un'immagine che dopo 0,15 secondi non c'è ancora lascia il posto a un'icona: mai un riquadro vuoto. Quelle già pronte arrivano prima, e l'icona non si vede. */
const Waiting = ({ of, className }: { readonly of: LucideIcon; readonly className?: string }) => (
  <span aria-hidden data-waiting className={cn('grid place-items-center text-foreground opacity-60 transition-opacity delay-150 duration-200 starting:opacity-0 *:size-[min(32px,50cqmin)]', className ?? 'absolute')}><Icon of={of} size={32} /></span>
)

/**
 * Un arredo o un prodotto, ritagliato al vivo, nei colori del negozio: sta dentro un `Picture`. Si chiede allo studio ogni volta che si
 * mostra: a tenerlo da parte ci pensa lui (docs/tecnica/negozio-3d.md, 4.6). Il nome sta sempre scritto accanto, quindi chi legge ad alta
 * voce qui non sente niente.
 */
export function Cutout({ model, crate = false, large, className, instead }: CutoutProps) {
  const shop = use(ShopContext), from = use(PicturesFrom) ?? shop
  if (!from) throw new Error('una miniatura sta sopra il negozio, dentro ShopView, o sotto PicturesFrom')
  const { studio, company: { main, second } } = from, language = useLanguage(), [picture, setPicture] = useState<CutOut | null>(null)
  useEffect(() => {
    let here = true
    // cambiati i colori del negozio l'indirizzo di prima non c'è più: chi lo stava ritagliando non lo aspetta più nessuno
    studio.draw(crate ? { crate: model } : { model }, { language, main, second, large }).then(cutOut).then((ready) => { if (here) setPicture(ready) }).catch((error: unknown) => { if (here) report(error) })
    return () => { here = false }
  }, [studio, model, crate, large, language, main, second])
  if (!picture) return instead ?? <Waiting of={iconOf(model, crate)} className={className} />
  const tilted = !className && !crate && TILTED.includes(model)
  const style: CSSProperties = { backgroundImage: `url("${picture.src}")`, aspectRatio: picture.ratio, ...(className ? {} : { width: widthIn(picture.ratio, tilted), rotate: tilted ? `${ANGLE}deg` : undefined }) }
  return <span aria-hidden style={style} className={cn('block bg-contain bg-center bg-no-repeat', className ?? 'absolute')} />
}

interface MiniatureProps extends Omit<CutoutProps, 'className'> {
  readonly tone?: PictureTone
  /** Quanto è grande il riquadro. */
  readonly className?: string
  /** Ciò che sta sopra l'immagine: un'etichetta, il segno nell'angolo. */
  readonly children?: ReactNode
}

/** La miniatura nel suo riquadro azzurro, dentro una tessera. */
export function Miniature({ tone, className, children, ...picture }: MiniatureProps) {
  return <Picture tone={tone} className={className}><Cutout {...picture} />{children}</Picture>
}
