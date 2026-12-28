'use client'

import { useRef } from 'react'
import type { Notice } from '@/shared/notices'
import type { NoticesPage } from '@/shared/pages/notices'
import { bell } from '@/text'
import { useLastPage, useShop } from '../game/shop'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Card } from '../parts/card'
import { Empty } from '../parts/empty'
import { useOwnFocus } from '../parts/focus'
import { PageGuard } from '../parts/page-guard'
import { NoticeRow } from './notice-row'

interface NoticesWindowProps {
  /** Gli ultimi sette giorni, invece di quelli da sistemare o da leggere. */
  readonly week: boolean
  /** Quelli che aggiunge la pagina: finché durano stanno in cima. */
  readonly own: readonly Notice[]
}

/** La finestrella degli avvisi (SC-124): scende dalla campana. */
export function NoticesWindow({ week, own }: NoticesWindowProps) {
  const { page } = useLastPage<NoticesPage>(useShop(), week ? { page: 'notices', show: 'week' } : { page: 'notices' })
  return page && <Opened page={page} week={week} own={own} />
}

function Opened({ page, week, own }: NoticesWindowProps & { readonly page: NoticesPage }) {
  const { controls, memory } = useShop(), { buttons, words } = useTexts(bell), box = useRef<HTMLElement>(null), notices = [...own, ...page.notices]
  useOwnFocus(box)
  return (
    <Card
      ref={box} tabIndex={-1} name={words.notices} onClose={() => controls.close()} point={memory.point('notices')}
      // sotto resta sempre il posto della riga (SC-129): se no, quando se ne va, i pulsanti si sposterebbero
      className="pointer-events-auto max-h-[calc(100%-72px)] w-drop starting:translate-x-0 starting:-translate-y-3"
      bottom={<div className="flex justify-end"><Button tone="quiet" size="small" onClick={() => controls.showWeek(!week)}>{week ? buttons.week : buttons.toFix}</Button></div>}
    >
      <PageGuard>
        {notices.length === 0 ? <Empty>{words.allGood}</Empty> : (
          <ul className="flex flex-col gap-2">{notices.map((notice) => <NoticeRow key={notice.id} notice={notice} now={page.at} from={words.notices} />)}</ul>
        )}
      </PageGuard>
    </Card>
  )
}
