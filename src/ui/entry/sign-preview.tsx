'use client'

import { cn } from 'cn'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Tint } from '@/shared/basics'
import type { Studio } from '@/shared/world'
import { entry } from '@/text'
import { useLanguage, useTexts } from '../language'
import { report } from '../report'

interface SignPreviewProps {
  /** Ciò che c'è scritto sull'insegna: può essere ancora vuoto. */
  readonly front: string
  readonly symbol: number
  readonly main: Tint
  readonly second: Tint
  readonly avatar: 0 | 1
  readonly createStudio?: () => Studio
}

/**
 * L'insegna come verrà sulla facciata, con l'avatar accanto (SC-22). La disegna lo studio del negozio 3D, e finché non è pronta la nuova resta
 * quella di prima. Se lo studio non si carica qui non si vede niente, ma la partita si crea lo stesso.
 */
export function SignPreview({ front, symbol, main, second, avatar, createStudio }: SignPreviewProps) {
  const { words } = useTexts(entry).newGame, language = useLanguage(), studio = useStudio(createStudio), [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    if (!studio) return
    let here = true
    async function draw(studio: Studio): Promise<void> {
      const address = await studio.draw({ front, symbol, avatar }, { language, main, second }), image = new Image()
      image.src = address
      // si aspetta che sia pronta da mostrare: altrimenti fra una lettera e l'altra il riquadro resterebbe vuoto un attimo
      await image.decode()
      if (here) setPicture(address)
    }
    // appena arriva una lettera nuova quella di prima non interessa più, nemmeno se intanto non è riuscita
    draw(studio).catch((error: unknown) => { if (here) report(error) })
    return () => { here = false }
  }, [studio, front, symbol, main, second, avatar, language])

  return (
    <div className="aspect-3/2 overflow-hidden rounded-2xl bg-muted shadow-xl">
      {/* eslint-disable-next-line @next/next/no-img-element -- è un indirizzo di questa pagina, non un file da scaricare */}
      <img src={picture ?? undefined} alt={words.sign} className={cn('size-full object-contain transition-opacity duration-300', !picture && 'opacity-0')} />
    </div>
  )
}

/** Lo studio che disegna, finché la pagina è aperta. */
function useStudio(create: (() => Studio) | undefined): Studio | null {
  const [studio, setStudio] = useState<Studio | null>(null), begin = useEffectEvent(() => create)
  useEffect(() => {
    let mine: Studio | null = null, here = true
    async function open(): Promise<void> {
      const create = begin()
      if (!here || !create) return
      mine = create()
      setStudio(mine)
    }
    open().catch(report)
    return () => {
      here = false
      mine?.close()
    }
  }, [])
  return studio
}
