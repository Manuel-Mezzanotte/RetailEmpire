'use client'

import { useRef, type ReactNode } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId, Named } from '@/shared/basics'
import type { OrderLine } from '@/shared/commands'
import type { SkippedPage } from '@/shared/pages/skipped'
import { dayOf } from '@/shared/slots'
import { bars, bell, furnitureName, tablet } from '@/text'
import type { Skipping } from '../game/controls'
import { Miniature } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { NoticeRow } from '../notices/notice-row'
import { usePageName } from '../parts/back'
import { Card } from '../parts/card'
import { Empty } from '../parts/empty'
import { FillBar } from '../parts/fill-bar'
import { useOwnFocus } from '../parts/focus'
import { Picture } from '../parts/picture'
import { ShortName } from '../parts/product-tiles'
import { Tile, TileButton } from '../parts/tile'
import { minuteOf } from './slots'
import { isDark, Sky } from './sky'

const LOOK = 'pointer-events-auto starting:translate-x-0 starting:opacity-100'

/** Mentre il tempo corre (SC-137): il giorno e l'ora a cui è arrivato, sotto il cielo di quell'ora, e quanto manca. Non si ferma e non si chiude (PA-84). */
export function Running({ skipping: { from, now, until } }: { readonly skipping: Skipping }) {
  const { top, opening: { words } } = useTexts(bars), done = (now - from) / Math.max(1, until - from), reached = top.words.time({ minute: now, day: dayOf(now) }), title = words.until({ at: until, now: from }), minute = minuteOf(now)
  return (
    <Card name={title} width="opening" className={LOOK}>
      <Tile className="p-2 pb-3">
        <Picture className="h-28 low:h-24">
          <Sky minute={minute} />
          <p className={`strong relative text-[40px] leading-none font-semibold tabular-nums ${isDark(minute) ? 'text-white' : 'text-[#1d2f4d]'}`}>{reached}</p>
        </Picture>
        <div role="progressbar" aria-label={title} aria-valuenow={Math.round(done * 100)} aria-valuetext={reached} className="mt-2.5 px-1"><FillBar value={done} of={1} /></div>
      </Tile>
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
    <Card ref={box} tabIndex={-1} name={name} width="opening" onClose={() => controls.close()} className={LOOK}>
      {goods.length + parcels.length > 0 && (
        <Part title={words.arrived}>
          {goods.map((one) => <Arrived key={one.product} {...one} />)}
          {parcels.map((one) => <Thing key={one.id} thing={one} />)}
        </Part>
      )}
      {built.length > 0 && <Part title={words.built}>{built.map((one) => <Thing key={one.id} thing={one} />)}</Part>}
      {notices.length > 0 && <Part title={titles.notices} long>{notices.map((notice) => <NoticeRow key={notice.id} notice={notice} now={at} from={name} />)}</Part>}
      {goods.length + parcels.length + built.length + notices.length === 0 && <Empty>{words.nothing}</Empty>}
    </Card>
  )
}
/** Un gruppo di tessere con il suo titolo, due per riga. `long`: una per riga. */
function Part({ title, long = false, children }: { readonly title: string; readonly long?: boolean; readonly children: ReactNode }) {
  return <section className="mb-1.5"><h3 className="strong mb-1.75 pl-1.5 text-lg leading-tight">{title}</h3><ul className={long ? 'grid gap-2.5' : 'grid grid-cols-2 gap-2.5'}>{children}</ul></section>
}

/** Un prodotto arrivato, e quanti colli: cliccandolo si apre la sua pagina. */
function Arrived({ product, crates }: OrderLine) {
  const { controls } = useShop(), { words } = useTexts(tablet).products, from = usePageName()
  return <Row model={product} name={nameOf(product)[useLanguage()]} note={words.crates({ crates })} onClick={() => controls.go({ to: 'products', at: { page: { of: product } } }, from)} />
}
/** Un arredo arrivato o montato: cliccandolo la vista ci va, e si apre la sua scheda. */
function Thing({ thing }: { readonly thing: Named }) {
  const { controls } = useShop(), from = usePageName()
  return <Row model={thing.model} name={furnitureName(thing, useLanguage())} onClick={() => controls.go({ to: 'card', of: thing.id }, from)} />
}
function Row({ model, name, note, onClick }: { readonly model: CatalogId; readonly name: string; readonly note?: string; readonly onClick: () => void }) {
  return (
    <li>
      <TileButton onClick={onClick} className="grid w-full grid-cols-[62px_minmax(0,1fr)] items-center gap-2.75 rounded-[15px] p-1.75 text-left leading-[1.15] [--thick:5px]">
        <Miniature model={model} className="h-13" />
        <span className="block min-w-0"><ShortName className="text-[17px]" most={16}>{name}</ShortName>{note && <span className="block text-muted-foreground">{note}</span>}</span>
      </TileButton>
    </li>
  )
}
