import type { ReactNode } from 'react'
import { GAME_NAME } from '@/shared/brand'
import { Backdrop } from './backdrop'

/**
 * La cornice di ciò che viene prima di giocare: il nome del gioco e le scelte a sinistra, su poco più di un terzo della finestra (SC-21), e a
 * destra lo sfondo. Il nome sta sempre nello stesso punto: passando da una schermata all'altra non si muove. Le misure crescono con la
 * finestra; nella più piccola (SC-169) la registrazione ci sta tutta.
 */
export function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <main className="relative isolate h-full overflow-hidden">
      <Backdrop />
      <section className="flex h-full w-[max(37%,488px)] flex-col gap-[clamp(16px,2.6vh,32px)] pt-[clamp(16px,16px+(100vh-620px)*0.4,200px)] pr-2 pb-4 pl-[clamp(48px,4.2vw,96px)]">
        <GameTitle />
        <div className="flex min-h-0 max-w-[480px] flex-col">{children}</div>
      </section>
    </main>
  )
}

/** Il logo con il nome accanto, che è una scritta vera (AS-131, AS-134). Il logo è più alto della riga ma non la allarga: sotto non si sposta niente. */
function GameTitle() {
  const [first, second] = GAME_NAME.split(' ')
  return (
    <h1 className="font-condensed text-[clamp(40px,6.45vh,60px)] leading-none font-semibold tracking-tight whitespace-nowrap">
      {/* eslint-disable-next-line @next/next/no-img-element -- è già della misura giusta, e il gioco non usa le immagini ridimensionate da Next */}
      <img src="/logo/logo.webp" alt="" className="-my-[.3em] mr-[.2em] inline-block size-[1.35em] align-middle" />
      {first} <span className="text-final">{second}</span>
    </h1>
  )
}
