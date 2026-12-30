import type { ReactNode } from 'react'
import { GAME_NAME } from '@/shared/brand'
import { Backdrop } from './backdrop'

/**
 * Quanto è larga l'insegna: 376, meno se la finestra è bassa, e ancora meno se c'è un messaggio: così il vassoio ci sta tutto. La registrazione è la pagina più alta, e si fa
 * riconoscere da sé (`data-tall`): lì l'insegna è più piccola.
 */
const SIGN = [
  '[--sign:clamp(236px,(100vh-509px)*1.3,376px)] low:[--sign:236px] low:has-[[role=alert]]:[--sign:196px]',
  'has-data-tall:[--sign:clamp(190px,(100vh-754px)*1.3,376px)] short:has-data-tall:[--sign:clamp(150px,(100vh-505px)*1.3,376px)]',
].join(' ')

/**
 * La cornice di ciò che viene prima di giocare (SC-21): a sinistra un vassoio con l'insegna, che è il logo (AS-130), e sotto ciò che c'è da
 * fare; dietro, il negozio. L'insegna sporge dal vassoio e lì prende il posto della tenda.
 */
export function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <main className={`relative isolate h-full overflow-hidden ${SIGN}`}>
      <Backdrop />
      {/* in alto c'è il posto di ciò che sporge, in basso quello dello spessore */}
      <div className="absolute inset-y-0 left-[clamp(28px,3.05vw,72px)] flex w-[470px] flex-col justify-center pt-[calc(var(--sign)*.2+8px)] pb-6.5 low:left-7">
        <section className="tray flex min-h-0 flex-col [--color-urgent:var(--color-loss-on-tray)]">
          <h1 className="-mt-[calc(var(--sign)*.2)] shrink-0 self-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- piccola, e già della misura giusta */}
            <img src="/logo/sign.webp" alt={GAME_NAME} width={1000} height={765} className="h-auto w-(--sign) drop-shadow-[0_10px_9px_rgb(24_44_80/28%)]" />
          </h1>
          <div className="scrolls flex min-h-0 flex-col px-6.5 pt-6 pb-7 low:px-5.5 low:pt-3 low:pb-5 short:has-data-tall:px-5.5 short:has-data-tall:pt-2.5 short:has-data-tall:pb-4">{children}</div>
        </section>
      </div>
    </main>
  )
}
