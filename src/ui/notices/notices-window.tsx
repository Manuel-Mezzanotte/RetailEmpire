'use client'

import { X } from 'lucide-react'
import { useRef } from 'react'
import type { Notice } from '@/shared/notices'
import type { NoticesPage } from '@/shared/pages/notices'
import { bell, parts } from '@/text'
import { useLastPage, useShop } from '../game/shop'
import { useTexts } from '../language'
import { IconButton } from '../parts/button'
import { Card } from '../parts/card'
import { Empty } from '../parts/empty'
import { useOwnFocus } from '../parts/focus'
import { PageGuard } from '../parts/page-guard'
import { Segments } from '../parts/segments'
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
  const { controls, memory } = useShop(), { buttons, words } = useTexts(bell), { close } = useTexts(parts).words, box = useRef<HTMLElement>(null), notices = [...own, ...page.notices]
  // «Da sapere» è ciò che non chiede niente: sta sotto, più piccolo
  const toFix = notices.filter(({ level }) => level !== 'info'), toKnow = notices.filter(({ level }) => level === 'info')
  const list = (some: readonly Notice[]) => <ul className="grid gap-2.75">{some.map((notice) => <NoticeRow key={notice.id} notice={notice} now={page.at} from={words.notices} />)}</ul>
  useOwnFocus(box)
  return (
    <Card
      ref={box} tabIndex={-1} name={words.notices} width="notices" point={memory.point('notices')}
      // sotto resta sempre il posto della riga (SC-129): se no, quando se ne va, l'elenco si allungherebbe sotto il puntatore
      className="pointer-events-auto max-h-[calc(100%-92px)] starting:translate-x-0 starting:-translate-y-3"
      head={(
        <div className="flex items-center gap-2.5 pl-1.5">
          <b aria-hidden className="strong mr-auto text-[21px] leading-none">{words.notices}</b>
          <Segments
            small label={words.show} chosen={week ? 'week' : 'toFix'} onChoose={(id) => controls.showWeek(id === 'week')}
            all={[{ id: 'toFix', name: buttons.toFix, count: toFix.filter(({ until }) => until === null).length }, { id: 'week', name: buttons.week }]}
          />
          <IconButton icon={X} label={close} onClick={() => controls.close()} />
        </div>
      )}
    >
      <PageGuard>
        {notices.length === 0 && <Empty>{words.none}</Empty>}
        {toFix.length > 0 && list(toFix)}
        {toKnow.length > 0 && <section className="grid gap-2.75"><h3 className="pt-1 pl-1.5 text-[17px] leading-tight font-semibold text-muted-foreground">{words.toKnow}</h3>{list(toKnow)}</section>}
      </PageGuard>
    </Card>
  )
}
