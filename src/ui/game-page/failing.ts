// «La partita non si salva» (PA-104). Lo sanno solo i salvataggi, non le regole: l'avviso lo aggiunge la pagina, finché dura (SC-129).
import { useEffect, useRef, useState } from 'react'
import type { Time } from '@/shared/basics'
import type { Notice } from '@/shared/notices'
import type { BarPage } from '@/shared/pages/bar'
import type { OpenShop } from '../game/open-shop'

/** L'avviso per `GameScreen`. Un clic apre «Partita»: lì si legge a che punto sono le copie. */
export function useFailing(shop: OpenShop | null, failing: boolean): readonly Notice[] | undefined {
  const [notices, setNotices] = useState<readonly Notice[]>(), last = useRef<Time>(0)
  useEffect(() => {
    if (!shop || !failing) return
    let since: Time | null = null
    const bar = shop.rules.watch<BarPage>({ page: 'bar' }, (page) => {
      if (!page || since !== null) return
      // con un'ora già detta sarebbe lo stesso avviso, e in pausa l'ora non cambia: se il guaio torna si deve leggere un'altra volta
      since = last.current = Math.max(page.minute, last.current + 1)
      setNotices([{ id: -1, code: 'save.failing', level: 'urgent', about: null, data: {}, since, until: null, read: false, goTo: { page: { page: 'settings' } } }])
    })
    return () => {
      bar.stop()
      setNotices(undefined)
    }
  }, [shop, failing])
  return notices
}
