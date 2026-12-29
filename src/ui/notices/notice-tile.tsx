'use client'

import { cn } from 'cn'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Notice } from '@/shared/notices'
import { format, sayNotice } from '@/text'
import { useLanguage } from '../language'
import { Amount } from '../parts/amount'
import { Icon } from '../parts/icon'
import { NoticeMark } from '../parts/notice-mark'
import { goalOf } from './goal'
import { PictureOf } from './picture-of'
import { What } from './what'

interface NoticeTileProps {
  readonly notice: Notice
  /** Cliccato: si va dove porta (SC-127). */
  readonly onClick: () => void
  /** Più piccola: ciò che è solo da sapere, e la riga di ciò che è appena successo. */
  readonly small?: boolean
  /** A destra, in alto: l'ora. */
  readonly children?: ReactNode
  /** In basso a destra, al posto della freccia. */
  readonly corner?: ReactNode
  readonly className?: string
}

/** Un avviso (SC-124): di che cosa parla, quanto è grave, che cosa succede e che cosa fare. Se porta da qualche parte si preme tutta la tessera, e ha la freccia. */
export function NoticeTile({ notice, onClick, small = false, children, corner, className }: NoticeTileProps) {
  const { second } = sayNotice(notice, useLanguage()), goes = goalOf(notice.goTo) !== null, over = notice.until !== null
  return (
    <div
      className={cn(
        'relative grid items-center gap-3.5 leading-tight', goes ? 'press' : 'tile', small ? 'grid-cols-[62px_minmax(0,1fr)_auto]' : 'grid-cols-[84px_minmax(0,1fr)_auto]', 'py-2.25 pr-3 pl-2.25 pb-3',
        // finito, il segno resta e il colore no
        over && 'text-muted-foreground **:[[role=img]]:bg-muted-foreground', className,
      )}
    >
      <NoticeMark corner level={notice.level} />
      <PictureOf notice={notice} className={cn(small ? 'h-12' : 'h-17.5 low:h-14.5', over && 'opacity-55')} />
      <div className="min-w-0">
        {/* quelli da leggere sono in grassetto (SC-126) */}
        <What notice={notice} onClick={onClick} className={cn('block', small ? 'text-[17px]' : 'text-lg', 'leading-tight', !notice.read && !over ? 'strong' : 'font-normal')} />
        <span className="block font-normal text-muted-foreground"><Second notice={notice}>{second}</Second></span>
      </div>
      <div className="grid max-w-33 content-between justify-items-end self-stretch text-right font-normal text-muted-foreground">
        <span>{children}</span>
        {corner ?? (goes && <Icon of={ChevronRight} size={22} bold />)}
      </div>
    </div>
  )
}

/** Che cosa fare. L'utile di un giorno è soldi: ha il segno e il colore (AS-28). */
function Second({ notice: { code, data }, children }: { readonly notice: Notice; readonly children: string }) {
  const { money } = format[useLanguage()], profit = Number(data.profit)
  if (code !== 'day.closed') return children
  return <>{children.slice(0, children.indexOf(money(profit)))}<Amount cents={profit} /></>
}
