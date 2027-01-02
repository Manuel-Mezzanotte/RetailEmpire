'use client'

import { cn } from 'cn'
import { useLayoutEffect, useRef } from 'react'
import { nameOf } from '@/catalog'
import type { Delivery, OrdersPage } from '@/shared/pages/orders'
import type { SignPage } from '@/shared/pages/sign'
import { TINTS } from '@/shared/tints'
import { format, tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { Empty } from '../../parts/empty'
import { ShownName } from './shown-name'

/** «Ordini inviati» (SC-79): ogni consegna è un camion sulla strada, dalla prima che arriva. Fino a due sono larghe quanto la pagina, poi si affiancano. */
export function SentOrders() {
  const shop = useShop(), page = usePage<OrdersPage>(shop, { page: 'orders' }), { buttons, words } = useTexts(tablet).products
  if (!page) return null
  const { deliveries, at } = page, wide = deliveries.length <= 2
  if (!deliveries.length) return <Empty action={{ text: buttons.goOrder, onClick: () => shop.controls.go({ to: 'products', at: { page: 'order' } }, null) }}>{words.noOrders}</Empty>
  return (
    <ul aria-label={buttons.sent} className={cn('scrolls -mx-1 grid min-h-0 flex-1 gap-3.75 px-1 pb-1 low:gap-2.75', wide ? 'grid-rows-2' : 'auto-rows-[minmax(190px,1fr)] grid-cols-2 low:auto-rows-[minmax(132px,1fr)]')}>
      {deliveries.map((delivery) => <OnTheRoad key={delivery.order} delivery={delivery} now={at} wide={wide} />)}
    </ul>
  )
}

/** Quanti prodotti si leggono sotto la strada: gli altri diventano «+2». */
const SHOWN = { wide: 6, half: 3 } as const

/** Una consegna: quando arriva, il camion a che punto è, che cosa porta. */
function OnTheRoad({ delivery: { arrives, left, goods }, now, wide }: { readonly delivery: Delivery; readonly now: number; readonly wide: boolean }) {
  const language = useLanguage(), { words } = useTexts(tablet).products, { count } = format[language], some = goods.slice(0, wide ? SHOWN.wide : SHOWN.half), others = goods.slice(some.length)
  return (
    <li className={cn('tile grid grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 text-lg low:gap-1.5 low:text-base', wide ? 'px-5.5 pt-4.5 pb-5 low:px-4 low:pt-3 low:pb-3.5' : 'px-4 pt-3 pb-3.5 low:px-3 low:pt-2 low:pb-2.5')}>
      <p className="flex items-baseline gap-3.5 pb-0.5 leading-[1.3] whitespace-nowrap">
        <b className={cn('strong tracking-[-0.03em]', wide ? 'text-[50px] leading-none' : 'text-[38px] leading-none low:text-[28px] low:leading-none')}>{words.arrivesAt({ at: arrives, now })}</b>
        <span className={cn('strong', left === 0 && 'text-warning')}>{left === 0 ? words.waiting : words.arrivesIn({ left })}</span>
        <span className="ml-auto text-muted-foreground">{words.crates({ crates: goods.reduce((sum, { crates }) => sum + crates, 0) })}</span>
      </p>
      <Road arrives={arrives} wide={wide} />
      <ul className={cn('flex min-w-0 gap-2.5 whitespace-nowrap low:gap-3.5', wide ? 'text-lg leading-[1.1]' : 'text-[17px] leading-[1.1] low:text-base low:leading-[1.1]')}>
        {some.map(({ product, units }) => (
          <li key={product} className={cn('flex min-w-0 items-center gap-2.25 low:gap-1.75', wide ? 'pr-6.5' : 'pr-2.5 low:pr-0')}>
            <Miniature model={product} className={cn('shrink-0', wide ? 'h-14.5 w-16.5 low:h-10.5 low:w-12' : 'h-11 w-12 low:h-8.5 low:w-10')} />
            <div className="min-w-0"><ShownName product={product} /><p className="text-muted-foreground">{words.units({ units, product })}</p></div>
          </li>
        ))}
        {others.length > 0 && <li title={others.map(({ product }) => nameOf(product)[language]).join(', ')} className="strong flex items-center">+{count(others.length)}</li>}
      </ul>
    </li>
  )
}

/** Da quanto lontano si vede arrivare un camion, in tempo del gioco: due ore. Chi è più lontano aspetta in fondo alla strada. */
const FAR = 120_000
const BUSHES = [[6, 30], [17, 22], [29, 38], [43, 26], [55, 34], [68, 24]] as const

interface RoadProps extends Pick<Delivery, 'arrives'> { readonly wide: boolean }
/** La strada, il negozio in fondo, e il camion che ci si avvicina. È un disegno: l'ora e quanto manca stanno già scritti sopra. */
function Road({ arrives, wide }: RoadProps) {
  return (
    <div aria-hidden className="relative min-h-0 overflow-hidden rounded-2xl [container-type:size] bg-[linear-gradient(180deg,#cfe6f4_0_46%,#a9c98c_46%_58%,#e6ddcb_58%_62%,#4c5a70_62%_93%,#3c485c_93%)] after:absolute after:inset-x-0 after:top-[77%] after:-mt-0.5 after:h-1 after:bg-[repeating-linear-gradient(90deg,#f3d36c_0_26px,transparent_26px_50px)]">
      {BUSHES.map(([left, size]) => <span key={left} className="absolute bottom-[42%] rounded-[50%_50%_46%_46%] bg-[#7fae62] opacity-75" style={{ left: `${left}%`, width: size, height: size }} />)}
      <Storefront className={cn('absolute right-0 bottom-[38%] z-1', wide ? 'h-[min(118px,58%)]' : 'h-[min(76px,58%)]')} />
      <Truck arrives={arrives} wide={wide} />
    </div>
  )
}

/**
 * Il camion va avanti un poco a ogni fotogramma, con l'orologio del negozio che si vede: in pausa è fermo. Si sposta solo lui, da 0 (lontano)
 * a 1 (arrivato), senza ridisegnare la pagina. *Perché `transform`:* con `left` il browser lo appoggia sul punto intero più vicino, e va a scatti.
 */
function Truck({ arrives, wide }: RoadProps) {
  const { world } = useShop(), truck = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    let request = 0, last = -1
    const move = (): void => {
      request = requestAnimationFrame(move)
      const near = 1 - Math.min(Math.max(arrives - world.time(), 0), FAR) / FAR
      if (near !== last) truck.current?.style.setProperty('--near', String(last = near))
    }
    move()
    return () => cancelAnimationFrame(request)
  }, [arrives, world])
  return (
    <span
      ref={truck}
      className={cn(
        'absolute bottom-[13%] left-0 z-2 aspect-[811/371] translate-x-[calc(var(--from)*(1-var(--near))+var(--to)*var(--near)-100%)] bg-contain bg-center bg-no-repeat drop-shadow-[0_3px_2px_rgb(20_30_50/35%)] will-change-transform',
        // appena partito, dove c'è posto, si vede già tutto: è lungo poco più del doppio di quanto è alto
        wide ? 'h-[min(118px,76%)] [--from:min(258px,167cqh)] [--to:86cqw]' : 'h-[min(74px,62%)] [--from:22cqw] [--to:87cqw]',
      )}
      style={{ backgroundImage: 'url(/photos/truck-side.webp)' }}
    />
  )
}

/** Il negozio di chi gioca, visto dalla strada: muro, fascia e porta con i suoi due colori. */
function Storefront({ className }: { readonly className: string }) {
  const sign = usePage<SignPage>(useShop(), { page: 'sign' })
  if (!sign) return null
  const main = TINTS[sign.main].color, second = TINTS[sign.second].color
  return (
    <svg viewBox="0 0 120 76" className={className}>
      <path d="M8 22h108v54H8z" fill="#f4f1e8" />
      <path d="M8 62h108v14H8z" fill={main} />
      <path d="M4 12h116v14H4z" fill="#fbfaf6" />
      <path d="M4 24h116v4H4z" fill={second} />
      <circle cx="18" cy="18" r="5" fill={main} />
      <path d="M27 16h38v5H27z" fill="#1d2f4d" />
      <path d="M20 36h24v40H20z" fill="#bcd9e6" />
      <path d="M31 36h2v40h-2z" fill="#fbfaf6" />
      <path d="M54 36h54v20H54z" fill="#bcd9e6" />
      <path d="M58 40h8l-8 10z" fill="#fff" opacity=".6" />
    </svg>
  )
}
