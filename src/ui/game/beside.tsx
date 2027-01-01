'use client'

import { cn } from 'cn'
import { Check, X, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { getFurniture, getGoods, holds, nameOf } from '@/catalog'
import type { FurnitureLook } from '@/shared/frame'
import type { Reason } from '@/shared/reasons'
import { bars, format, furnitureName, sayReason, type Language } from '@/text'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'
import { isInHand, type About, type Beside as Words, type Open } from './controls'
import { useShop } from './shop'

/** Quanto la scritta sta discosta dal puntatore, e da ogni bordo della finestra. */
const AWAY = { x: 18, y: 18 }, EDGE = 8

/**
 * La riga nel negozio, accanto al puntatore o alla sagoma: il nome di ciò che si indica (SC-35), il prezzo o il motivo di una posa (SC-41),
 * un rifiuto, che per un pulsante sta sopra di lui (SC-39). Si sposta scrivendo nella pagina, senza passare da React: può farlo a ogni
 * fotogramma. Resta sempre dentro la finestra, anche se la sagoma ne è uscita, e non passa sopra la scheda: solo il rifiuto di un suo pulsante
 * si legge lì.
 */
export function Beside({ words, open }: { readonly words: Words; readonly open: Open }) {
  const { controls } = useShop(), language = useLanguage(), box = useRef<HTMLDivElement>(null), size = useRef({ width: 0, height: 0 })
  const inside = contents(words, open, language), above = words.is === 'refusal' && words.above
  // per eccesso: un terzo di punto in più e al bordo della finestra non ci starebbe
  useLayoutEffect(() => { if (box.current) size.current = { width: Math.ceil(box.current.getBoundingClientRect().width), height: box.current.offsetHeight } })
  useEffect(() => controls.follow((x, y, covered) => {
    const { width, height } = size.current, last = { left: window.innerWidth - (above ? 0 : covered) - width - EDGE, top: window.innerHeight - height - EDGE }
    // se a destra non ci sta si mette a sinistra del puntatore, mai sotto: coprirebbe ciò che si sta guardando
    const beside = x + AWAY.x > last.left ? x - AWAY.x - width : x + AWAY.x
    const left = Math.min(above ? x : beside, last.left), top = above ? y - height - EDGE : Math.min(y + AWAY.y, last.top)
    if (box.current) box.current.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
  }), [controls, inside, above])
  if (!inside) return null
  return (
    <div ref={box} role={words.is === 'refusal' ? 'alert' : undefined} className="pointer-events-none absolute top-0 left-0 on-bar flex w-max max-w-80 items-center gap-2 rounded-[13px] px-3 py-1.5 leading-tight font-semibold">
      {inside}
    </div>
  )
}

function contents(words: Words, open: Open, language: Language): ReactNode {
  if (words.is === 'thing') return pointed(words.about, words.shelf, language)
  // con Maiusc in mano può restarne uno che non ci si può più permettere (CO-54, 14)
  const why = words.why ?? (open.is === 'placing' ? open.quote?.can.buy : null)
  if (why) return <Refused why={why} language={language} />
  if (!isInHand(open)) return null
  return <><Sign of={Check} tone="bg-pose-yes" />{open.is === 'moving' ? bars[language].placing.words.free : format[language].money(open.quote?.price ?? open.price)}</>
}

/** Sì o no, con il segno e con lo stesso colore che la sagoma ha per terra (AS-30). */
const Sign = ({ of, tone }: { readonly of: LucideIcon; readonly tone: string }) => <span className={cn('grid size-5.5 shrink-0 place-items-center rounded-[7px] text-white', tone)}><Icon of={of} size={16} bold /></span>

function Refused({ why, language }: { readonly why: Reason; readonly language: Language }) {
  // un gesto che la pagina non doveva permettere: una frase non c'è, e resta la croce
  return <><Sign of={X} tone="bg-pose-no" />{why.code !== 'impossible' && sayReason(why, language)}</>
}

/** Il nome, e il numero che conta di più. */
function pointed(about: About, shelf: number | null, language: Language): string {
  const { words } = bars[language].pointer
  if ('crates' in about) return words.crates(about)
  if ('aboard' in about) return words.truck(about)
  if ('left' in about) return ''                                 // non ancora: la spesa a terra
  if ('piece' in about) return nameOf(about.piece)[language]
  return [furnitureName(about, language), number(about, shelf, language)].filter(Boolean).join(' · ')
}
function number(about: FurnitureLook, shelf: number | null, language: Language): string | null {
  const { words } = bars[language].pointer
  if (about.state === 'ghost') return words.onTheWay
  if (about.state === 'parcel') return words.toBuild
  if (about.line) return words.inLine({ line: about.line })
  // con un ripiano solo è quello, anche se il puntatore è sulla cornice
  const which = about.shelves.length === 1 ? 1 : shelf, on = which === null ? undefined : about.shelves.at(which - 1)
  if (!on?.product) return null
  return words.onShelf({ product: on.product, units: on.units, holds: holds(getFurniture(about.model), getGoods(on.product)) })
}
