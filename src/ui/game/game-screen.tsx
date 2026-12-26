'use client'

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { GameToOpen, OpenWire } from '@/runtime/client'
import type { Studio } from '@/shared/world'
import { useLanguage } from '../language'
import { SmallWindowNotice } from '../parts/full-screen-notice'
import { InBrowser } from '../parts/in-browser'
import { openShop, type CreateWorld, type GameStatus, type OpenShop } from './open-shop'
import { ShopView } from './shop-view'

interface GameScreenProps {
  /**
   * Quale partita: `start` da «Nuova partita», `saved` da «Continua» e «Carica partita», `ready` dalle pagine di sviluppo. Si legge una
   * volta sola, quando la schermata compare: per aprirne un'altra, o per riprovare, le si cambia la `key`.
   */
  readonly game: GameToOpen
  /** A che punto è. Chi la apre ci mette sopra il caricamento, finché non arriva `open`. */
  readonly onStatus: (status: GameStatus) => void
  /** La pagina «Partita»: chi apre la partita sa salvarla e uscirne. L'ingranaggio la apre nel tablet; se manca non c'è nemmeno lui (SC-15). */
  readonly gamePage?: ReactNode
  readonly createWorld?: CreateWorld
  readonly createStudio?: () => Studio
  readonly openWire?: OpenWire
}

/** La schermata del negozio: compare e apre la partita, se ne va e la chiude. Sopra il negozio ci sono barre, tablet e schede. */
export function GameScreen({ game, onStatus, gamePage, createWorld, createStudio, openWire }: GameScreenProps) {
  const screen = useRef<HTMLDivElement>(null), place = useRef<HTMLDivElement>(null), [shop, setShop] = useState<OpenShop | null>(null), language = useLanguage()
  // si parte da «Media» (AS-135)
  const settings = () => ({ quality: 'medium', language, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches } as const)
  const tell = useEffectEvent(onStatus)
  const open = useEffectEvent((inside: HTMLElement) =>
    openShop(game, { place: inside, settings: settings(), tell: (status) => tell(status), opened: setShop, createWorld, createStudio, openWire }))
  const show = useEffectEvent((open: OpenShop) => open.world.settings(settings()))

  useEffect(() => {
    if (!place.current) return
    const close = open(place.current)
    return () => {
      setShop(null)
      close()
    }
  }, [])
  // cambiata lingua, cambiano anche le scritte nel negozio, senza ricaricare (SC-185)
  useEffect(() => { if (shop) show(shop) }, [shop, language])
  useEffect(() => screen.current ? keepGestures(screen.current) : undefined, [])

  return (
    <div ref={screen} className="fixed inset-0 overflow-hidden select-none">
      <div ref={place} className="absolute inset-0" />
      {shop && <ShopView shop={shop} gamePage={gamePage} />}
      <InBrowser><SmallWindowNotice /></InBrowser>
    </div>
  )
}

/** Il pizzico non ingrandisce mai la pagina, nemmeno sopra le barre e il tablet (SC-207). Sul negozio lo usa già lui, per avvicinare. */
function keepGestures(screen: HTMLElement): () => void {
  const stopPinch = (event: WheelEvent): void => { if (event.ctrlKey) event.preventDefault() }, stop = (event: Event): void => event.preventDefault()
  // `passive: false`: senza, il browser non lascia fermare la rotella. Safari il pizzico lo chiama `gesture`
  screen.addEventListener('wheel', stopPinch, { passive: false })
  for (const name of ['gesturestart', 'gesturechange']) screen.addEventListener(name, stop, { passive: false })
  return () => {
    screen.removeEventListener('wheel', stopPinch)
    for (const name of ['gesturestart', 'gesturechange']) screen.removeEventListener(name, stop)
  }
}
