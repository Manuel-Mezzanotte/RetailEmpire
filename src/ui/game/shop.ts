'use client'

// La partita aperta, per tutto ciò che si vede sopra il negozio: a chi chiedere le pagine, che cosa si sta facendo, le miniature.
import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react'
import type { BarPage } from '@/shared/pages/bar'
import type { PageBase, PageRequest } from '@/shared/pages'
import type { Now } from './controls'
import type { OpenShop } from './open-shop'

export interface ShownShop extends OpenShop {
  /** La barra in alto è una pagina sempre aperta: la tiene uno solo, e la leggono in due. `null` finché non arriva. */
  readonly bar: BarPage | null
  /** «Ricarica» (SC-128). */
  readonly reload?: () => void
}
export const ShopContext = createContext<ShownShop | null>(null)

export function useShop(): ShownShop {
  const shop = use(ShopContext)
  if (!shop) throw new Error('questo pezzo sta solo sopra il negozio, dentro ShopView')
  return shop
}

/** Che cosa è aperto e come si guarda, adesso. */
export const useControls = ({ controls }: Pick<OpenShop, 'controls'>): Now => useSyncExternalStore(controls.watch, controls.now, controls.now)

/** Una pagina delle regole, tenuta aperta finché chi la chiede è sullo schermo. `undefined`: non è ancora arrivata; `null`: quella cosa non c'è più. */
export function usePage<Page extends PageBase>(shop: Pick<OpenShop, 'rules'>, request: PageRequest): Page | null | undefined {
  const { page, isNew } = useLastPage<Page>(shop, request)
  // la risposta alla domanda di prima non è più quella giusta
  return isNew ? page : undefined
}
/**
 * Come `usePage`, per una domanda che cambia sotto le dita, come un carrello: finché non arriva la risposta nuova si tiene quella di prima, e
 * ciò che si legge non lampeggia. `isNew`: è già la risposta alla domanda di adesso.
 */
export function useLastPage<Page extends PageBase>({ rules }: Pick<OpenShop, 'rules'>, request: PageRequest): { readonly page: Page | null | undefined; readonly isNew: boolean } {
  const question = JSON.stringify(request), [answer, setAnswer] = useState<{ readonly question: string; readonly page: Page | null } | null>(null)
  useEffect(() => rules.watch<Page>(JSON.parse(question) as PageRequest, (page) => setAnswer({ question, page })).stop, [rules, question])
  return { page: answer?.page, isNew: answer?.question === question }
}
