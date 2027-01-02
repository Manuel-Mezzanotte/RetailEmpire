'use client'

import { Check, ReceiptText, User } from 'lucide-react'
import { PAPER_BAGS } from '@/catalog'
import type { CheckoutPage } from '@/shared/pages/checkout'
import { cards, format } from '@/text'
import { Cutout } from '../game/miniature'
import { ProductSpot } from '../game/names'
import { useLanguage, useTexts } from '../language'
import { FillBar } from '../parts/fill-bar'
import { Icon } from '../parts/icon'
import { NoticeMark } from '../parts/notice-mark'
import { Picture } from '../parts/picture'
import { Owner } from '../parts/portrait'
import { Tile } from '../parts/tile'
import { Fact } from './fact'
import { Shopper } from './shopper'

interface CheckoutFactsProps {
  readonly page: CheckoutPage
  /** Che ci sei tu, o che ci stai andando, è già scritto sotto, al posto di «Servi» (SC-57). */
  readonly isSaidBelow: boolean
}
/** Ciò che si legge di una cassa (SC-59): la fila disegnata com'è, da quanto aspetta il primo, chi serve, le buste (ME-112) e gli scontrini di oggi. */
export function CheckoutFacts({ page, isSaidBelow }: CheckoutFactsProps) {
  const { waiting, serves, receipts, shelves } = page, { words } = useTexts(cards).checkout, { count } = format[useLanguage()]
  const needsBags = shelves.some(({ missing }) => missing)
  return (
    <>
      <Tile className="p-2 pb-2.75 low:pb-2">
        {!serves && waiting > 0 && <NoticeMark level="urgent" corner />}
        <Line page={page} />
        <div className="flex h-9.25 items-baseline gap-2.5 px-2 pt-2.25 text-lg leading-tight whitespace-nowrap low:h-8.5 low:pt-1.5">
          <b className="strong text-[28px] leading-none tracking-[-0.02em]">{words.inLine({ waiting })}</b>
          <span className="min-w-0 truncate text-muted-foreground">{page.waited !== null && words.since({ waited: page.waited })}</span>
          <b className="strong ml-auto">
            {needsBags ? <span className="text-loss">{words.noBags}</span>
            : serves === 'here' ? !isSaidBelow && <span className="flex items-center gap-1.5 self-center text-gain"><Icon of={Check} bold />{words.isHere}</span>
            : serves === 'going' ? !isSaidBelow && words.isGoing
            : waiting > 0 && <span className="text-loss">{words.nobody}</span>}
          </b>
        </div>
      </Tile>
      {shelves.map(({ units, holds, missing }, index) => (
        <Fact key={index} small isMissing={missing} isUrgent={missing} picture={<><Cutout model={PAPER_BAGS} /><ProductSpot product={PAPER_BAGS} /></>} number={count(units)} words={words.outOf({ holds })}>
          <FillBar value={units} of={holds} className="mt-1.5" />
        </Fact>
      ))}
      <Fact small picture={<Icon of={ReceiptText} size={40} />} number={count(receipts)} words={words.receipts({ receipts })} />
    </>
  )
}

/** Quanti se ne disegnano: dopo gli altri il numero lo dice già, e di più sarebbero un mucchio. */
const DRAWN = 8
/** Dove comincia il primo e dove finisce l'ultimo, in punti; e quanto sta uno dall'altro, se c'è posto. */
const FIRST = 124, ROOM = 194, APART = 74
/** Chi serve, la cassa, e i clienti uno dietro l'altro, con addosso ciò che hanno nel negozio. Le altezze sono parti del riquadro: in una finestra bassa si stringe tutto insieme. */
function Line({ page: { model, line, people, serves } }: Pick<CheckoutFactsProps, 'page'>) {
  const drawn = line.slice(0, DRAWN), step = Math.min(APART, ROOM / Math.max(1, drawn.length - 1)), isLong = drawn.length > 4
  return (
    <Picture tone="floor" className="h-32 low:h-24">
      {serves === 'here'
        ? <Owner pose="scan" className="top-[11cqh] left-2 h-[153cqh] w-20 low:left-3 low:w-15" />
        : <span className={`absolute bottom-[23cqh] left-3.5 grid h-[56cqh] w-11.5 place-items-center rounded-[15px] border-3 border-dashed ${line.length ? 'border-loss text-loss' : 'border-muted-foreground text-muted-foreground'} low:w-10`}><Icon of={User} size={26} /></span>}
      {drawn.map((look, index) => <Shopper key={people?.[index]?.id ?? index} look={look} person={people?.[index]} height={isLong ? '66cqh' : '78cqh'} className="bottom-0" style={{ left: FIRST + index * step, zIndex: DRAWN - index }} />)}
      <Cutout model={model} className="absolute bottom-[3cqh] left-14 z-9 h-[72cqh]" />
    </Picture>
  )
}
