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
 * L'insegna come verrà sulla facciata, con l'avatar accanto (SC-22). La disegna lo studio del negozio 3D: l'indirizzo arriva quando l'immagine si
 * può già mostrare, e fino ad allora resta quella di prima. Se lo studio non si carica qui non si vede niente, ma la partita si crea lo stesso.
 */
export function SignPreview({ front, symbol, main, second, avatar, createStudio }: SignPreviewProps) {
  const { words } = useTexts(entry).newGame, language = useLanguage(), studio = useStudio(createStudio), [picture, setPicture] = useState<string | null>(null)
  useEffect(() => {
    if (!studio) return
    let here = true
    // appena arriva una lettera nuova quella di prima non interessa più, nemmeno se intanto non è riuscita
    studio.draw({ front, symbol, avatar }, { language, main, second })
      .then((address) => { if (here) setPicture(address) })
      .catch((error: unknown) => { if (here) report(error) })
    return () => { here = false }
  }, [studio, front, symbol, main, second, avatar, language])

  return (
    <div className="tile p-2.5 low:p-2">
      <div className="picture size-full rounded-[14px]">
        {/* eslint-disable-next-line @next/next/no-img-element -- è un indirizzo di questa pagina, non un file da scaricare */}
        <img src={picture ?? undefined} alt={words.sign} className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', !picture && 'opacity-0')} />
        {/* chi si è scelto sta davanti alla facciata, con la sua ombra */}
        <span aria-hidden className="absolute right-[14.5%] bottom-[2.6%] h-[3.4%] w-[11%] rounded-[50%] bg-[rgb(60_50_40/28%)] blur-[3px]" />
        {/* eslint-disable-next-line @next/next/no-img-element -- piccola, e già della misura giusta */}
        <img src={`/photos/standing-${avatar}.webp`} alt="" className="absolute right-[15%] bottom-[4%] h-[45%] max-w-none" />
      </div>
    </div>
  )
}

/** Lo studio che disegna, finché la pagina è aperta. */
function useStudio(create: (() => Studio) | undefined): Studio | null {
  const [studio, setStudio] = useState<Studio | null>(null), begin = useEffectEvent(() => create)
  useEffect(() => {
    let mine: Studio | null = null, here = true
    async function open(): Promise<void> {
      // chi si registra non scarica ancora il negozio 3D: comincia ad arrivare qui, e con «Crea partita» c'è già
      const create = begin() ?? (await import('@/world')).createStudio
      if (!here) return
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
