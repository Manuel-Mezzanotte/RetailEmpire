'use client'

import { cn } from 'cn'
import { BrickWall, Package, ShoppingBag, Store, type LucideIcon } from 'lucide-react'
import { createContext, use, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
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

/** Quante schermate prima di vedersi si chiede un'immagine: chi scorre la trova già al suo posto. */
const EARLY = 1
/** Dove sta un riquadro: si vede, manca meno di una schermata, o di più. */
type Where = 'seen' | 'near' | 'far'
type Tell = (where: Where) => void
interface Box { seen: boolean; near: boolean; readonly told: Set<Tell> }
interface Watcher { readonly boxes: Map<Element, Box>; readonly observers: readonly IntersectionObserver[] }

/** Per tutto ciò che scorre insieme ne basta uno. */
const watchers = new WeakMap<Element, Watcher>()
const whereIs = ({ seen, near }: Box): Where => (seen ? 'seen' : near ? 'near' : 'far')

/** Ciò che fa scorrere un riquadro, in su o di lato; se niente, la pagina. */
function scrollerOf(box: Element): Element {
  for (let at = box.parentElement; at; at = at.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(at)
    if (/auto|scroll/.test(overflowX + overflowY)) return at
  }
  return document.documentElement
}
function watcherOf(scroller: Element): Watcher {
  const known = watchers.get(scroller)
  if (known) return known
  const boxes = new Map<Element, Box>(), root = scroller === document.documentElement ? null : scroller
  // prima chi si vede, poi chi sta per arrivare: chiedono in quest'ordine
  const observers = (['seen', 'near'] as const).map((which) => new IntersectionObserver((changed) => {
    for (const { target, isIntersecting } of changed) {
      const box = boxes.get(target)
      if (!box) continue
      box[which] = isIntersecting
      for (const tell of box.told) tell(whereIs(box))
    }
  }, { root, rootMargin: which === 'near' ? `${EARLY * 100}%` : '0px' }))
  const watcher = { boxes, observers }
  watchers.set(scroller, watcher)
  return watcher
}

/** Dice dove sta un riquadro, subito e ogni volta che cambia. Restituisce ciò che smette. */
function follow(element: Element, tell: Tell): () => void {
  const scroller = scrollerOf(element), { boxes, observers } = watcherOf(scroller), box = boxes.get(element) ?? { seen: false, near: false, told: new Set<Tell>() }
  boxes.set(element, box)
  box.told.add(tell)
  for (const observer of observers) observer.observe(element)
  // gli osservatori rispondono al fotogramma dopo, e un'immagine già pronta si deve vedere dal primo
  const { top, bottom, left, right } = element.getBoundingClientRect(), view = scroller === document.documentElement ? new DOMRect(0, 0, innerWidth, innerHeight) : scroller.getBoundingClientRect()
  box.seen ||= bottom > view.top && top < view.bottom && right > view.left && left < view.right
  tell(whereIs(box))
  return () => {
    box.told.delete(tell)
    if (box.told.size || boxes.get(element) !== box) return
    boxes.delete(element)
    for (const observer of observers) observer.unobserve(element)
  }
}

/**
 * Un arredo o un prodotto, ritagliato al vivo, nei colori del negozio: sta dentro un `Picture`. Si chiede allo studio ogni volta che si
 * mostra, e solo quando sta per vedersi: a tenerlo da parte ci pensa lui (docs/tecnica/negozio-3d.md, 4.6). Il nome sta sempre scritto
 * accanto, quindi chi legge ad alta voce qui non sente niente.
 */
export function Cutout({ model, crate = false, large, className, instead }: CutoutProps) {
  const shop = use(ShopContext), from = use(PicturesFrom) ?? shop
  if (!from) throw new Error('una miniatura sta sopra il negozio, dentro ShopView, o sotto PicturesFrom')
  const { studio, company: { main, second } } = from, language = useLanguage(), [picture, setPicture] = useState<CutOut | null>(null), place = useRef<HTMLElement>(null)
  useEffect(() => {
    const box = place.current?.parentElement
    if (!box) return
    let now: Where = 'far', asked: AbortController | null = null
    const ask = (signal: AbortSignal, ahead: boolean): void => {
      studio.draw(crate ? { crate: model } : { model }, { language, main, second, large, ahead: ahead || undefined, signal }).then(cutOut).then((ready) => {
        if (signal.aborted) return
        stop()
        setPicture(ready)
      // cambiati i colori del negozio l'indirizzo di prima non c'è più: chi lo stava ritagliando non lo aspetta più nessuno
      }).catch((error: unknown) => { if (!signal.aborted) report(error) })
    }
    const stop = follow(box, (where) => {
      if (where === now) return
      const before = asked
      now = where
      asked = where === 'far' ? null : new AbortController()
      if (asked) ask(asked.signal, where === 'near')
      // dopo la nuova, così chi si vede tiene il posto che aveva; uscito prima che fosse pronta, lo lascia
      before?.abort()
    })
    return () => {
      stop()
      asked?.abort()
    }
  }, [studio, model, crate, large, language, main, second])
  return <>{picture ? <Ready picture={picture} tilted={!className && !crate && TILTED.includes(model)} className={className} /> : instead ?? <Waiting of={iconOf(model, crate)} className={className} />}<i hidden ref={place} /></>
}

function Ready({ picture, tilted, className }: { readonly picture: CutOut; readonly tilted: boolean; readonly className?: string }) {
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
