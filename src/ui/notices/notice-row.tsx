'use client'

import { useEffect, useRef } from 'react'
import type { Time } from '@/shared/basics'
import type { Notice } from '@/shared/notices'
import { bell } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { NoticeTile } from './notice-tile'

interface NoticeRowProps {
  readonly notice: Notice
  readonly now: Time
  /** Come si chiama la pagina a cui poi si torna. */
  readonly from: string
}
/** Un avviso in un elenco, con l'ora; di uno finito anche quando è finito (SC-130). */
export function NoticeRow({ notice, now, from }: NoticeRowProps) {
  const { controls } = useShop(), { words } = useTexts(bell), row = useRef<HTMLLIElement>(null), { id, level, since, until } = notice, isNew = !notice.read && until === null
  // in un elenco lungo si è letto solo ciò a cui si è arrivati scorrendo (SC-126)
  useEffect(() => {
    if (!isNew || !row.current) return
    const watcher = new IntersectionObserver((seen) => { if (seen.some(({ isIntersecting }) => isIntersecting)) controls.saw({ id, since }) }, { threshold: 0.5 })
    watcher.observe(row.current)
    return () => watcher.disconnect()
  }, [controls, id, since, isNew])
  return (
    <li ref={row}>
      <NoticeTile notice={notice} small={level === 'info'} onClick={() => controls.goToNotice(notice, from)}>{until === null ? words.when({ since, now }) : words.solved({ since, until, now })}</NoticeTile>
    </li>
  )
}
