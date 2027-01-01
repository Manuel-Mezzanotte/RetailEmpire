'use client'

// «Ordina» è un catalogo solo, che scorre da un reparto all'altro (SC-77). I tasti dei reparti portano al loro, e scorrendo si accende
// quello che si sta guardando.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** Quanta parte di ciò che si vede deve aver raggiunto un reparto perché sia quello che si guarda. */
const REACHED = 0.3

const scrollerIn = (box: HTMLElement | null): HTMLElement | null => box?.querySelector<HTMLElement>('.scrolls') ?? null

/** Dove comincia ogni reparto: la sua prima tessera porta `data-group`, e il titolo le sta subito prima. Il primo reparto non ne ha uno. */
function startsIn(scroller: HTMLElement): readonly { readonly group: string; readonly top: number }[] {
  const from = scroller.getBoundingClientRect().top + parseFloat(getComputedStyle(scroller).paddingTop) - scroller.scrollTop
  return [...scroller.querySelectorAll<HTMLElement>('[data-group]')].map((tile, at) => {
    const first = at > 0 && tile.previousElementSibling ? tile.previousElementSibling : tile
    return { group: tile.dataset.group ?? '', top: first.getBoundingClientRect().top - from }
  })
}
const lastTop = ({ scrollHeight, clientHeight }: HTMLElement): number => scrollHeight - clientHeight

/** Il reparto che si guarda da qui. In fondo è l'ultimo, anche se è corto e non arriva mai in cima. */
function groupAt(scroller: HTMLElement): string | undefined {
  const starts = startsIn(scroller), { scrollTop, clientHeight } = scroller
  if (scrollTop > 0 && scrollTop >= lastTop(scroller) - 1) return starts.at(-1)?.group
  return starts.findLast(({ top }) => top <= scrollTop + clientHeight * REACHED)?.group ?? starts.at(0)?.group
}

interface Departments {
  /** Ciò che contiene il catalogo. */
  readonly box: RefObject<HTMLDivElement | null>
  /** Si è scelto un reparto dal suo tasto: ci si va anche se è già quello acceso. */
  readonly goTo: () => void
}

/** `group`: il reparto scelto; `on`: il catalogo c'è, e non si sta cercando; `onSee`: scorrendo se n'è raggiunto un altro. */
export function useDepartments(group: string | undefined, on: boolean, onSee: (group: string) => void): Departments {
  const box = useRef<HTMLDivElement>(null), [asked, ask] = useState(0), answered = useRef(0), jumpedTo = useRef<number | null>(null)
  useLayoutEffect(() => {
    const scroller = scrollerIn(box.current), isAsked = answered.current !== asked
    answered.current = asked
    if (!on || !scroller) return
    const top = startsIn(scroller).find((one) => one.group === group)?.top
    // tornando qui si resta dov'era arrivato lo scorrimento, se quel reparto si vede ancora
    if (top === undefined || (!isAsked && groupAt(scroller) === group)) return
    scroller.scrollTop = top
    jumpedTo.current = scroller.scrollTop
  }, [group, on, asked])
  const see = useEffectEvent((scroller: HTMLElement) => {
    // è arrivato dove lo si è mandato: un reparto corto, in fondo, non arriva in cima, ma è quello che si è scelto
    if (scroller.scrollTop === jumpedTo.current) return
    jumpedTo.current = null
    const now = groupAt(scroller)
    if (now !== undefined && now !== group) onSee(now)
  })
  useEffect(() => {
    const scroller = scrollerIn(box.current)
    if (!on || !scroller) return
    const follow = (): void => see(scroller)
    scroller.addEventListener('scroll', follow, { passive: true })
    return () => scroller.removeEventListener('scroll', follow)
  }, [on])
  return { box, goTo: () => ask((times) => times + 1) }
}
