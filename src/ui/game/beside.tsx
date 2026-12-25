'use client'

import { Check, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { getFurniture, getProduct, holds, nameOf } from '@/catalog'
import type { FurnitureLook } from '@/shared/frame'
import type { Reason } from '@/shared/reasons'
import { bars, format, furnitureName, sayReason, type Language } from '@/text'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'
import type { About, Beside as Words, Open } from './controls'
import { useShop } from './shop'

/** Quanto la scritta sta discosta dal puntatore, e da ogni bordo della finestra. */
const AWAY = { x: 18, y: 18 }, EDGE = 8

/**
 * La riga nel negozio, accanto al puntatore o alla sagoma: il nome di ciò che si indica (SC-35), il prezzo o il motivo di una posa (SC-41),
 * un rifiuto (SC-39). Si sposta scrivendo nella pagina, senza passare da React: può farlo a ogni fotogramma.
 */
export function Beside({ words, open }: { readonly words: Words; readonly open: Open }) {
  const { controls } = useShop(), language = useLanguage(), box = useRef<HTMLDivElement>(null), size = useRef({ width: 0, height: 0 })
  const inside = contents(words, open, language)
  useLayoutEffect(() => { if (box.current) size.current = { width: box.current.offsetWidth, height: box.current.offsetHeight } })
  useEffect(() => controls.follow((x, y) => {
    const { width, height } = size.current
    // se a destra non ci sta si mette a sinistra del puntatore, mai sotto: coprirebbe ciò che si sta guardando
    const left = x + AWAY.x + width + EDGE > window.innerWidth ? x - AWAY.x - width : x + AWAY.x
    const top = Math.min(y + AWAY.y, window.innerHeight - height - EDGE)
    if (box.current) box.current.style.transform = `translate(${Math.round(Math.max(EDGE, left))}px, ${Math.round(top)}px)`
  }), [controls, inside])
  if (!inside) return null
  return (
    <div ref={box} role={words.is === 'refusal' ? 'alert' : undefined} className="pointer-events-none absolute top-0 left-0 flex w-max max-w-80 items-center gap-1.5 rounded-xl on-bar px-3 py-1.5 text-sm font-semibold">
      {inside}
    </div>
  )
}

function contents(words: Words, open: Open, language: Language): ReactNode {
  if (words.is === 'thing') return pointed(words.about, words.shelf, language)
  // con Maiusc in mano può restarne uno che non ci si può più permettere (CO-54, 14)
  const why = words.why ?? (open.is === 'placing' ? open.quote?.can.buy : null)
  if (why) return <Refused why={why} language={language} />
  if (open.is !== 'placing') return null
  return <><span className="text-pose-yes"><Icon of={Check} /></span>{format[language].money(open.quote?.price ?? open.price)}</>
}

function Refused({ why, language }: { readonly why: Reason; readonly language: Language }) {
  // un gesto che la pagina non doveva permettere: una frase non c'è, e resta la croce
  return <><span className="text-pose-no"><Icon of={X} /></span>{why.code !== 'impossible' && sayReason(why, language)}</>
}

/** Il nome, e il numero che conta di più. */
function pointed(about: About, shelf: number | null, language: Language): string {
  const { words } = bars[language].pointer
  if ('crates' in about) return words.crates(about)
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
  return words.onShelf({ product: on.product, units: on.units, holds: holds(getFurniture(about.model), getProduct(on.product)) })
}
