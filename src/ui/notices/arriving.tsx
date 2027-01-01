'use client'

import { cn } from 'cn'
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import type { Notice } from '@/shared/notices'
import { bell, sayNotice } from '@/text'
import type { Point } from '../game/controls'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { NoticeMark } from '../parts/notice-mark'
import { createArrivals } from './arrivals'
import { What } from './what'

interface ArrivingProps {
  /** Quelli che aggiunge la pagina e non le regole: vengono prima. */
  readonly own: readonly Notice[]
  /** Quelli gravi appena arrivati, come li dice la campana. */
  readonly fresh: readonly Notice[]
  /** Ciò che è aperto intanto, il tablet o la finestrella: cliccandola si parte da lì, e poi ci si può tornare (SC-04). `null`: niente, e sta sotto la campana. */
  readonly from: string | null
  /** Su una riga sola: sta sulla tenda del tablet, che è alta poco. */
  readonly thin?: boolean
}

/**
 * La riga di ciò che è appena successo (SC-129). Questo pezzo resta sempre nella pagina, anche quando non dice niente: ricorda che cosa ha
 * già detto.
 */
export function Arriving({ own, fresh, from, thin = false }: ArrivingProps) {
  const { controls, sounds } = useShop(), language = useLanguage(), { words } = useTexts(bell), pointer = usePointer(), box = useRef<HTMLDivElement>(null)
  const [arrivals] = useState(() => createArrivals(sounds)), line = useSyncExternalStore(arrivals.watch, arrivals.now, arrivals.now), isWaiting = line?.is === 'waiting'
  useEffect(() => arrivals.hear([...own.filter(({ level }) => level !== 'info'), ...fresh]), [arrivals, own, fresh])
  // chi sta per cliccare lì non deve trovarsi un'altra cosa sotto il puntatore: finché non se ne va, la riga aspetta
  useEffect(() => {
    if (!isWaiting) return
    const look = (): void => { if (!isInside(pointer.current, box.current)) arrivals.show() }
    look()
    window.addEventListener('pointermove', look)
    return () => window.removeEventListener('pointermove', look)
  }, [arrivals, isWaiting, pointer, from])

  /** Un clic: la riga ha finito, e si va. */
  const leave = (go: () => void): void => {
    arrivals.close()
    go()
  }
  const [notice, ...others] = line?.notices ?? []
  return (
    <div role="status" className="shrink-0">
      {line && notice && (
        <div
          ref={box}
          className={cn('on-bar relative flex items-center gap-3 pr-3.5 pl-3 transition-opacity duration-200', thin ? 'h-10 max-w-[calc(100vw-100px)] rounded-[13px] whitespace-nowrap' : 'w-notices rounded-[18px] py-2.5', isWaiting && 'invisible opacity-0', line.is === 'ready' && 'pointer-events-auto')}
        >
          <NoticeMark level={notice.level} />
          <div className={cn('flex min-w-0 grow leading-snug', thin ? 'items-baseline gap-2.5' : 'flex-col')}>
            <What notice={notice} onClick={() => leave(() => controls.goToNotice(notice, from))} className="strong text-lg leading-tight" />
            <span className={cn('text-muted-foreground', thin && 'truncate')}>{sayNotice(notice, language).second}</span>
          </div>
          {others.length > 0 && (
            <button
              type="button"
              className="press relative min-h-8 shrink-0 cursor-pointer rounded-[11px] px-3 [--thick:4px]"
              onClick={(event) => {
                leaveAfterClick(event)
                leave(() => controls.openNotices())
              }}
            >
              {words.others({ others: others.length })}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Dov'è il puntatore, letto solo quando serve. `null` finché non si muove, e quando è fuori dalla pagina. */
function usePointer(): RefObject<Point | null> {
  const at = useRef<Point | null>(null)
  useEffect(() => {
    const move = ({ clientX, clientY }: PointerEvent): void => { at.current = { x: clientX, y: clientY } }
    const leave = (): void => { at.current = null }
    window.addEventListener('pointermove', move, { capture: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move, { capture: true })
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
  return at
}
function isInside(point: Point | null, box: HTMLElement | null): boolean {
  if (!point || !box) return false
  const { left, right, top, bottom } = box.getBoundingClientRect()
  return point.x >= left && point.x <= right && point.y >= top && point.y <= bottom
}
