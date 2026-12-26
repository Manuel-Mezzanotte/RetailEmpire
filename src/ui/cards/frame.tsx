'use client'

import { useEffect, type ComponentProps } from 'react'
import type { PageBase, PageRequest } from '@/shared/pages'
import { thingOf, type Subject } from '../game/controls'
import { usePage, useShop } from '../game/shop'
import { Card } from '../parts/card'

/** La cornice di ogni scheda: il mirino riporta la vista su quella cosa (SC-36), la ✕ la chiude. */
export function Frame({ of, ...card }: { readonly of: Subject } & Omit<ComponentProps<typeof Card>, 'onFind' | 'onClose'>) {
  const { controls } = useShop()
  return <Card {...card} onFind={() => controls.flyTo(thingOf(of))} onClose={() => controls.close()} />
}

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
