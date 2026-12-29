'use client'

import { cn } from 'cn'
import { DoorClosed, DoorOpen, X } from 'lucide-react'
import { useId } from 'react'
import type { OpeningPage } from '@/shared/pages/opening'
import type { Saying } from '@/shared/pages/saying'
import { dayOf } from '@/shared/slots'
import { bars, parts, sayReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { IconButton } from '../parts/button'
import { Picture } from '../parts/picture'
import { Tile } from '../parts/tile'
import { Sky } from './sky'

/** Le dieci e mezza: il cielo dietro il cartello «Aperto», di giorno e di notte. */
const MORNING = 630

/** Che cosa c'è scritto sul cartello, e accanto fino a quando vale (SC-134). */
function useSays(says: Saying): { readonly sign: 'open' | 'closing' | 'closed'; readonly line: string; readonly strong: string } {
  const { words } = useTexts(bars).opening
  switch (says.code) {
    // le 24:00 sono ancora del giorno che finisce (PA-58)
    case 'shop.openUntil': return { sign: 'open', line: words.closesDay({ day: says.today ? null : dayOf(says.at - 1) }), strong: dayOf(says.at) === dayOf(says.at - 1) ? words.atHour(says) : words.atMidnight }
    case 'shop.openAlways': return { sign: 'open', line: words.untilPress, strong: words.pressClose }
    case 'shop.closedUntil': return { sign: says.closing ? 'closing' : 'closed', line: words.opensDay({ day: says.today ? null : dayOf(says.at) }), strong: words.atHour(says) }
    case 'shop.closedAlways': return { sign: says.closing ? 'closing' : 'closed', line: words.untilPress, strong: words.pressOpen }
    case 'shop.cannotOpen': return { sign: says.closing ? 'closing' : 'closed', line: words.notNow, strong: words.canOpen }
    default: return { sign: 'closed', line: words.firstTime, strong: words.byHand }
  }
}

/** In cima ad «Apertura»: il cartello con lo stato, fino a quando vale, «Apri ora» o «Chiudi ora» e la ✕. */
export function Board({ page: { says, can } }: { readonly page: Pick<OpeningPage, 'says' | 'can'> }) {
  const { controls } = useShop(), { top, opening: { buttons } } = useTexts(bars), { close } = useTexts(parts).words, language = useLanguage(), { sign, line, strong } = useSays(says), id = useId()
  const why = can.open && can.open.code !== 'impossible' ? can.open : null
  return (
    <Tile className="p-2">
      <div className="flex items-center gap-3.5">
        <Picture className="h-18 w-37.5 shrink-0 bg-linear-to-b from-[#22305a] to-[#42518a]">
          {sign === 'open' && <Sky minute={MORNING} />}
          <span className={cn(
            'relative mt-4 grid h-11 min-w-28 -rotate-3 place-items-center rounded-[11px] bg-linear-to-b from-white to-[#e9f1f7] px-2 text-[21px] whitespace-nowrap shadow-[0_4px_0_#9fb3c6]',
            'before:absolute before:-top-8.5 before:left-9 before:h-8.5 before:-skew-x-22 before:border-l-3 before:border-[#c3cde4]',
            'after:absolute after:-top-8.5 after:right-9 after:h-8.5 after:skew-x-22 after:border-l-3 after:border-[#c3cde4]',
          )}>
            <b className="strong">{top.words[sign]}</b>
          </span>
        </Picture>
        <p className="min-w-0 flex-1 text-[17px] leading-[1.15]"><span className="block font-semibold text-muted-foreground">{line}</span><b className="strong block text-[21px]">{strong}</b></p>
        <div className="mb-1.75 shrink-0">
          {/* Invio apre, ma non chiude: premuto due volte per sbaglio farebbe tutte e due le cose */}
          <CommandButton main size="small" icon={DoorOpen} command={{ do: 'shop.open' }} can={can.open} whyIn={id} className="min-h-12.5 px-5 [--thick:7px]">{buttons.open}</CommandButton>
          <CommandButton icon={DoorClosed} command={{ do: 'shop.close' }} can={can.close} className="min-h-12.5 rounded-[18px] px-5 text-lg">{buttons.close}</CommandButton>
        </div>
        <IconButton icon={X} label={close} onClick={() => controls.close()} className="self-start" />
      </div>
      {why && <p id={id} className="px-1 pt-2 pb-0.5 leading-tight text-balance">{sayReason(why, language)}</p>}
    </Tile>
  )
}
