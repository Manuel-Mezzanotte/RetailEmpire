'use client'

import { use, useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import type { PageBase, PageRequest } from '@/shared/pages'
import { thingOf, type Subject } from '../game/controls'
import { usePage, useShop } from '../game/shop'
import { CameFrom, type WayBack } from '../parts/back'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'

interface FrameProps extends Omit<ComponentProps<typeof Card>, 'onFind' | 'onClose'> {
  readonly of: Subject
  /** Qualcosa ha preso il posto della scheda (SC-05): il «‹» ci riporta, e il mirino intanto non c'è. */
  readonly back?: WayBack | null
}
/** La cornice di ogni scheda: il mirino riporta la vista su quella cosa (SC-36), la ✕ la chiude. Come ogni finestrella, la tastiera ci entra appena compare (SC-167). */
export function Frame({ of, back, children, ...card }: FrameProps) {
  const { controls } = useShop(), from = use(CameFrom), box = useRef<HTMLElement>(null)
  useOwnFocus(box)
  return <CameFrom value={back ?? from}><Card {...card} ref={box} tabIndex={-1} onFind={back ? undefined : () => controls.flyTo(thingOf(of))} onClose={() => controls.close()}>
    {/* un blocco solo: in una finestra bassa le tessere scorrono, e non si schiacciano una sull'altra */}
    {card.still ? children : <div className="card-tiles">{children}</div>}
  </Card></CameFrom>
}

/** Ciò che sta in fondo a una scheda, alla stessa distanza che c'è fra le tessere. `onOver`: il puntatore ci arriva sopra, o se ne va. */
export const Bottom = ({ children, onOver }: { readonly children: ReactNode; readonly onOver?: (isOver: boolean) => void }) => (
  <div onPointerEnter={() => onOver?.(true)} onPointerLeave={() => onOver?.(false)} className="-mt-1 flex flex-col gap-3 low:gap-1.75">{children}</div>
)

/** Quando la cosa non c'è più arriva `null`, e la sua scheda si chiude (SC-37). */
export function useGone(page: PageBase | null | undefined): void {
  const { controls } = useShop()
  useEffect(() => { if (page === null) controls.close() }, [page, controls])
}

/** La pagina di una scheda, finché la cosa c'è; `null` anche se non è ancora arrivata: per un attimo non si vede niente. */
export function useCardPage<Page extends PageBase>(request: PageRequest): Page | null {
  const page = usePage<Page>(useShop(), request)
  useGone(page)
  return page ?? null
}
