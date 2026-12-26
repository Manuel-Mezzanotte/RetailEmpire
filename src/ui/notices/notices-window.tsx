'use client'

import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { Time } from '@/shared/basics'
import type { Notice } from '@/shared/notices'
import type { NoticesPage } from '@/shared/pages/notices'
import { bell, sayNotice } from '@/text'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Button } from '../parts/button'
import { Card } from '../parts/card'
import { Empty } from '../parts/empty'
import { useOwnFocus } from '../parts/focus'
import { PageGuard } from '../parts/page-guard'
import { Sign } from './sign'
import { What } from './what'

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
          <ul className="flex flex-col gap-2">{notices.map((notice) => <Row key={notice.id} notice={notice} now={page.at} from={words.notices} />)}</ul>
        )}
      </PageGuard>
    </Card>
  )
}

interface RowProps {
  readonly notice: Notice
  readonly now: Time
  /** Come si chiama la pagina a cui poi si torna. */
  readonly from: string
}
/** Che cosa succede, che cosa fare e l'ora; di uno finito anche quando è finito (SC-130). Quelli da leggere sono in grassetto. */
function Row({ notice, now, from }: RowProps) {
  const { controls } = useShop(), { words } = useTexts(bell), row = useRef<HTMLLIElement>(null), { id, level, since, until } = notice
  const { second } = sayNotice(notice, useLanguage()), over = until !== null, isNew = !notice.read && !over
  // in un elenco lungo si è letto solo ciò a cui si è arrivati scorrendo (SC-126)
  useEffect(() => {
    if (!isNew || !row.current) return
    const watcher = new IntersectionObserver((seen) => { if (seen.some(({ isIntersecting }) => isIntersecting)) controls.saw({ id, since }) }, { threshold: 0.5 })
    watcher.observe(row.current)
    return () => watcher.disconnect()
  }, [controls, id, since, isNew])
  return (
    <li ref={row} className="relative grid grid-cols-[auto_1fr_auto] gap-x-3 rounded-xl border border-border bg-card px-3 py-2 transition-colors has-[button:hover]:border-primary">
      <span className="row-span-2"><Sign level={level} over={over} /></span>
      <What notice={notice} onClick={() => controls.goToNotice(notice, from)} className={cn('col-span-2', isNew && 'font-semibold', over && 'text-muted-foreground')} />
      <span className="text-sm text-muted-foreground">{second}</span>
      <span className="self-end text-sm text-muted-foreground">{over ? words.solved({ since, until, now }) : words.when({ since, now })}</span>
    </li>
  )
}
