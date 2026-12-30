'use client'

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { GameToOpen, OpenWire } from '@/runtime/client'
import type { Notice } from '@/shared/notices'
import type { Sounds } from '@/shared/sounds'
import type { Studio } from '@/shared/world'
import { useLanguage } from '../language'
import { SmallWindowNotice } from '../parts/full-screen-notice'
import { InBrowser } from '../parts/in-browser'
import { useQuality } from '../settings/quality'
import { sounds as real, wakeOnTouch } from '../sounds'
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
  /** La pagina «Account» delle impostazioni: anche questa la fa chi sa chi sta giocando. */
  readonly accountPage?: ReactNode
  /**
   * Gli avvisi che aggiunge chi apre la partita, e non le regole: «La partita non si salva» (PA-104). Passano sotto la campana davanti agli
   * altri. L'`id` sta sotto lo zero, e uno che ricomincia ha un `since` nuovo: così si legge un'altra volta.
   */
  readonly notices?: readonly Notice[]
  /** «Ricarica», nell'avviso di una versione nuova (SC-128): prima salva, e lo sa fare chi apre la partita. */
  readonly onReload?: () => void
  /** Ciò che chi salva la partita mette accanto all'ingranaggio quando una copia è da sincronizzare (SC-31). `null` quando non serve. */
  readonly cloud?: ReactNode
  readonly createWorld?: CreateWorld
  readonly createStudio?: () => Studio
  readonly openWire?: OpenWire
  /** Nelle prove, chi scrive che cosa si sentirebbe al posto delle casse. */
  readonly sounds?: Sounds
}

/** La schermata del negozio: compare e apre la partita, se ne va e la chiude. Sopra il negozio ci sono barre, tablet e schede. */
export function GameScreen({ game, onStatus, gamePage, accountPage, notices, onReload, cloud, createWorld, createStudio, openWire, sounds = real }: GameScreenProps) {
  const screen = useRef<HTMLDivElement>(null), place = useRef<HTMLDivElement>(null), [shop, setShop] = useState<OpenShop | null>(null), language = useLanguage(), quality = useQuality()
  const settings = () => ({ quality, language, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches })
  const tell = useEffectEvent(onStatus)
  const open = useEffectEvent((inside: HTMLElement) =>
    openShop(game, { place: inside, settings: settings(), sounds, tell: (status) => tell(status), opened: setShop, createWorld, createStudio, openWire }))
  const show = useEffectEvent((open: OpenShop) => open.world.settings(settings()))

  useEffect(() => {
    if (!place.current) return
    const close = open(place.current)
    return () => {
      setShop(null)
      close()
    }
  }, [])
  // cambiata lingua, cambiano anche le scritte nel negozio, senza ricaricare (SC-185); la qualità vale subito (SC-154)
  useEffect(() => { if (shop) show(shop) }, [shop, language, quality])
  useEffect(() => () => shop?.controls.newQuality(), [shop, quality])
  useEffect(() => screen.current ? keepGestures(screen.current) : undefined, [])
  useEffect(() => wakeOnTouch(sounds), [sounds])

  return (
    <div ref={screen} className="fixed inset-0 overflow-hidden select-none">
      <div ref={place} className="absolute inset-0" />
      {shop && <ShopView shop={shop} gamePage={gamePage} accountPage={accountPage} notices={notices} onReload={onReload} cloud={cloud} />}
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
