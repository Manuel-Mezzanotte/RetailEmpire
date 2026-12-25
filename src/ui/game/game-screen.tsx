'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { GameToOpen, OpenWire } from '@/runtime/client'
import { useLanguage } from '../language'
import { openShop, type CreateWorld, type GameStatus, type OpenShop } from './open-shop'

interface GameScreenProps {
  /**
   * Quale partita: `start` da «Nuova partita», `saved` da «Continua» e «Carica partita», `ready` dalle pagine di sviluppo. Si legge una
   * volta sola, quando la schermata compare: per aprirne un'altra, o per riprovare, le si cambia la `key`.
   */
  readonly game: GameToOpen
  /** A che punto è. Chi la apre ci mette sopra il caricamento, finché non arriva `open`. */
  readonly onStatus: (status: GameStatus) => void
  readonly createWorld?: CreateWorld
  readonly openWire?: OpenWire
}

/** La schermata del negozio: compare e apre la partita, se ne va e la chiude. Per ora c'è solo il negozio, senza barre né comandi. */
export function GameScreen({ game, onStatus, createWorld, openWire }: GameScreenProps) {
  const place = useRef<HTMLDivElement>(null), [shop, setShop] = useState<OpenShop | null>(null), language = useLanguage()
  // si parte da «Media» (AS-135)
  const settings = () => ({ quality: 'medium', language, calm: window.matchMedia('(prefers-reduced-motion: reduce)').matches } as const)
  const tell = useEffectEvent(onStatus)
  const open = useEffectEvent((inside: HTMLElement) =>
    openShop(game, { place: inside, settings: settings(), tell: (status) => tell(status), opened: setShop, createWorld, openWire }))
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

  return <div ref={place} className="fixed inset-0" />
}
