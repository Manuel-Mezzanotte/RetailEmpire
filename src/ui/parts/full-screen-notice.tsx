'use client'

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useRef, type ReactNode } from 'react'
import { parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { useWindowFits } from '../window-size'
import { Choices, enterPresses, type Choice, type OtherChoice } from './choice'

interface FullScreenNoticeProps {
  /** Che cosa succede. */
  readonly title: string
  /** Che cosa fare, le due copie, il nome e la password: ciò che serve a scegliere. */
  readonly children?: ReactNode
  /** Il pulsante principale, quello che preme Invio. */
  readonly main?: Choice
  readonly other?: OtherChoice
}

/**
 * Ciò che impedisce di giocare (SC-26). Copre tutta la finestra: né il mouse né la tastiera arrivano a ciò che sta sotto, che resta com'è
 * (SC-27). Esc non lo chiude: se ne va quando passa la causa, cioè quando chi lo mostra smette di farlo.
 */
export function FullScreenNotice({ title, children, main, other }: FullScreenNoticeProps) {
  const box = useRef<HTMLDivElement>(null)
  useKeys('screen', (event) => enterPresses(event, main, other))
  return (
    <AlertDialog.Root open onOpenChange={(_, details) => details.cancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-90 on-bar" />
        <AlertDialog.Popup ref={box} initialFocus={box} className="fixed inset-0 z-90 grid place-items-center overflow-y-auto p-4 outline-none">
          <div className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-card p-6 text-card-foreground shadow-2xl">
            <AlertDialog.Title className="text-xl font-semibold text-balance">{title}</AlertDialog.Title>
            {/* dentro ci possono stare due copie una accanto all'altra, o delle caselle: non è sempre un paragrafo */}
            {children && <AlertDialog.Description render={<div />}>{children}</AlertDialog.Description>}
            <Choices main={main} other={other} />
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

/** L'avviso della finestra troppo piccola (SC-169): va e viene da solo, mentre la si stringe e la si allarga. */
export function SmallWindowNotice() {
  const { words } = useTexts(parts), fits = useWindowFits()
  return fits ? null : <FullScreenNotice title={words.smallWindow}>{words.widen}</FullScreenNotice>
}
