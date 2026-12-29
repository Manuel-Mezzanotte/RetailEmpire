'use client'

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { cn } from 'cn'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { parts } from '@/text'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { useWindowFits } from '../window-size'
import { Choices, enterPresses, type Choice, type OtherChoice } from './choice'

/** Gli avvisi aperti insieme, in ordine di arrivo: capita se la finestra si stringe mentre se ne sta già leggendo uno. */
let open: readonly string[] = []
const watching = new Set<() => void>()
function change(next: readonly string[]): void {
  open = next
  watching.forEach((tell) => tell())
}
function watch(tell: () => void): () => void {
  watching.add(tell)
  return () => watching.delete(tell)
}
/** Se ne vede uno solo, l'ultimo arrivato (SC-03). Quelli sotto restano com'erano, con ciò che ci si è scritto. */
function useCovered(): boolean {
  const id = useId()
  useEffect(() => {
    change([...open, id])
    return () => change(open.filter((other) => other !== id))
  }, [id])
  return useSyncExternalStore(watch, () => open.includes(id) && open.at(-1) !== id, () => false)
}

/**
 * Passata la causa si torna dov'era chi giocava: nella casella in cui scriveva, o sul pulsante scelto con Tab. Base UI invece sceglierebbe da
 * sé l'ultimo pulsante premuto con il mouse, e Spazio premerebbe quello invece di mettere in pausa (SC-167).
 */
function useWayBack(): void {
  const [from] = useState(() => typeof document === 'undefined' ? null : document.activeElement)
  useEffect(() => () => {
    // un attimo dopo: se sotto c'è un altro avviso, adesso si vede di nuovo. Se intanto si è scelto altro, si resta lì
    queueMicrotask(() => { if (from instanceof HTMLElement && document.activeElement === document.body) from.focus({ preventScroll: true }) })
  }, [from])
}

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
  const box = useRef<HTMLDivElement>(null), chosen = useRef<HTMLElement>(null), covered = useCovered()
  useWayBack()
  // quello che torna davanti si riprende la tastiera, da dove l'aveva lasciata
  useEffect(() => { if (!covered) (chosen.current?.isConnected ? chosen.current : box.current)?.focus({ preventScroll: true }) }, [covered])
  useKeys('screen', (event) => enterPresses(event, main, other))
  return (
    <AlertDialog.Root open onOpenChange={(_, details) => details.cancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={cn('fixed inset-0 z-90 bg-foreground/45 backdrop-blur-[7px]', covered && 'invisible')} />
        <AlertDialog.Popup ref={box} initialFocus={box} finalFocus={false} onFocus={({ target }) => { chosen.current = target }} className={cn('fixed inset-0 z-90 grid place-items-center overflow-y-auto p-4 outline-none', covered && 'invisible')}>
          <div className="tray flex w-full max-w-lg flex-col gap-4 p-5">
            <AlertDialog.Title className="strong px-1 text-2xl leading-tight text-balance">{title}</AlertDialog.Title>
            {/* dentro ci possono stare due copie una accanto all'altra, o delle caselle: non è sempre un paragrafo */}
            {children && <AlertDialog.Description render={<div />} className="px-1 text-lg leading-snug">{children}</AlertDialog.Description>}
            <Choices main={main} other={other} wide />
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
