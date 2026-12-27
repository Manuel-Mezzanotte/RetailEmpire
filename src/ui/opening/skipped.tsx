'use client'

import { useRef, type ReactNode } from 'react'
import type { SkippedPage } from '@/shared/pages/skipped'
import { dayOf } from '@/shared/slots'
import { bars, bell } from '@/text'
import type { Skipping } from '../game/controls'
import { ThingName } from '../game/names'
import { usePage, useShop } from '../game/shop'
import { useTexts } from '../language'
import { NoticeRow } from '../notices/notice-row'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'
import { Crates } from '../tablet/products/crates'

const LOOK = 'pointer-events-auto w-drop starting:translate-x-0 starting:opacity-100'

/** Mentre il tempo corre (SC-137): il giorno e l'ora a cui è arrivato, e quanto manca. Non si ferma e non si chiude (PA-84). */
export function Running({ skipping: { from, now, until } }: { readonly skipping: Skipping }) {
  const { top, opening: { words } } = useTexts(bars), done = (now - from) / Math.max(1, until - from), reached = top.words.time({ minute: now, day: dayOf(now) }), title = words.until({ at: until, now: from })
  return (
    <Card name={title} className={LOOK}>
      <p className="py-2 text-center text-3xl font-semibold tabular-nums">{reached}</p>
      <div role="progressbar" aria-label={title} aria-valuenow={Math.round(done * 100)} aria-valuetext={reached} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full origin-left rounded-full bg-primary transition-transform duration-100 ease-linear motion-reduce:transition-none" style={{ transform: `scaleX(${done})` }} />
      </div>
    </Card>
  )
}

/** Dopo il salto (PA-83): che cosa è arrivato, che cosa è stato montato, e gli avvisi nati intanto. */
export function Skipped() {
  const page = usePage<SkippedPage>(useShop(), { page: 'skipped' })
  return page && <Summary page={page} />
}
function Summary({ page: { at, to, goods, parcels, built, notices } }: { readonly page: SkippedPage }) {
  const { controls } = useShop(), { top, opening: { words } } = useTexts(bars), titles = useTexts(bell).words, box = useRef<HTMLElement>(null), name = top.words.time({ minute: to, day: dayOf(to) })
  useOwnFocus(box)
  return (
    <Card ref={box} tabIndex={-1} name={name} onClose={() => controls.close()} className={LOOK}>
      <div className="flex flex-col gap-4">
        {goods.length + parcels.length > 0 && (
          <Part title={words.arrived}>
            {goods.map((one) => <li key={one.product}><Crates {...one} /></li>)}
            {parcels.map((one) => <li key={one.id}><ThingName of={one} /></li>)}
          </Part>
        )}
        {built.length > 0 && <Part title={words.built}>{built.map((one) => <li key={one.id}><ThingName of={one} /></li>)}</Part>}
        {notices.length > 0 && <Part title={titles.notices} className="mt-1 gap-2">{notices.map((notice) => <NoticeRow key={notice.id} notice={notice} now={at} from={name} />)}</Part>}
        {goods.length + parcels.length + built.length + notices.length === 0 && <p>{words.nothing}</p>}
      </div>
    </Card>
  )
}
function Part({ title, className = '', children }: { readonly title: string; readonly className?: string; readonly children: ReactNode }) {
  return <section><h3 className="font-semibold">{title}</h3><ul className={`flex flex-col ${className}`}>{children}</ul></section>
}
