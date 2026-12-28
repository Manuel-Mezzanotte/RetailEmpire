'use client'

import { cn } from 'cn'
import { useEffect, useRef } from 'react'
import type { Time } from '@/shared/basics'
import type { Notice } from '@/shared/notices'
import { bell, sayNotice } from '@/text'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Sign } from './sign'
import { What } from './what'

interface NoticeRowProps {
  readonly notice: Notice
  readonly now: Time
  /** Come si chiama la pagina a cui poi si torna. */
  readonly from: string
}
/** Un avviso in un elenco. Che cosa succede, che cosa fare e l'ora; di uno finito anche quando è finito (SC-130). Quelli da leggere sono in grassetto. */
export function NoticeRow({ notice, now, from }: NoticeRowProps) {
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
