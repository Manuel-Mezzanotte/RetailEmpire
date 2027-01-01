// Gli avvisi che non vengono dalle regole: da chi salva, «La partita non si salva» (PA-104) e «Il gioco è stato aggiornato» (SC-128); dal negozio
// 3D, «Il computer fa fatica» (SC-154). Li aggiunge la pagina, finché durano (SC-129).
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { SavesState } from '@/save/client'
import type { Time } from '@/shared/basics'
import type { Notice } from '@/shared/notices'
import type { BarPage } from '@/shared/pages/bar'
import type { OpenShop } from '../game/open-shop'

type Made = Pick<Notice, 'id' | 'code' | 'level' | 'goTo'>

/** Un clic apre «Partita»: lì si legge a che punto sono le copie. */
const FAILING: Made = { id: -1, code: 'save.failing', level: 'urgent', goTo: { page: { page: 'settings' } } }
const UPDATED: Made = { id: -2, code: 'game.updated', level: 'info', goTo: { action: 'reload' } }
/** Un clic apre «Gioco»: lì si sceglie «Bassa», e l'avviso se ne va. */
const SLOW: Made = { id: -3, code: 'game.slow', level: 'info', goTo: { page: { page: 'settings', show: 'general' } } }
/** La versione che sta girando qui. Il sito dice la sua insieme alle copie. */
const HERE = process.env.NEXT_PUBLIC_BUILD ?? 'dev'

/** Gli avvisi per `GameScreen`. */
export function useOwnNotices(shop: OpenShop | null, { failing, build }: Pick<SavesState, 'failing' | 'build'>): readonly Notice[] {
  const failed = useOwnNotice(shop, failing, FAILING), updated = useOwnNotice(shop, build !== null && build !== HERE, UPDATED), slow = useOwnNotice(shop, useSlow(shop), SLOW)
  return useMemo(() => [failed, slow, updated].filter((notice) => notice !== null), [failed, slow, updated])
}

/** Se con la qualità di adesso il computer fa fatica. */
function useSlow(shop: OpenShop | null): boolean {
  const now = (): boolean => shop?.controls.now().slow ?? false
  return useSyncExternalStore(shop?.controls.watch ?? unwatched, now, now)
}
const unwatched = (): (() => void) => () => {}

function useOwnNotice(shop: OpenShop | null, on: boolean, made: Made): Notice | null {
  const [notice, setNotice] = useState<Notice | null>(null), last = useRef<Time>(0)
  useEffect(() => {
    if (!shop || !on) return
    let since: Time | null = null
    const bar = shop.rules.watch<BarPage>({ page: 'bar' }, (page) => {
      if (!page || since !== null) return
      // con un'ora già detta sarebbe lo stesso avviso, e in pausa l'ora non cambia: se il guaio torna si deve leggere un'altra volta
      since = last.current = Math.max(page.minute, last.current + 1)
      setNotice({ ...made, about: null, data: {}, since, until: null, read: false })
    })
    return () => {
      bar.stop()
      setNotice(null)
    }
  }, [shop, on, made])
  return notice
}
