'use client'

import { cn } from 'cn'
import type { ReactNode } from 'react'
import type { OrderLine } from '@/shared/commands'
import { Cutout } from '../../game/miniature'
import { Picture } from '../../parts/picture'
import { Tile } from '../../parts/tile'

/** Le tessere stanno sotto la loro confezione, quindi nastro e tessere hanno le stesse colonne. Anche con un prodotto solo ce ne sono tre: una confezione da sola non diventa enorme. */
const COLUMNS = { 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5' } as const
export const columnsFor = (lines: number): keyof typeof COLUMNS => (lines <= 3 ? 3 : lines === 4 ? 4 : 5)

interface BeltProps {
  readonly lines: readonly OrderLine[]
  readonly columns: keyof typeof COLUMNS
  /** Ce n'è un altro sotto, e allora sono più bassi tutti e due. */
  readonly half: boolean
  /** La tessera di ogni prodotto, un `<li>`. */
  readonly children: ReactNode
}

/** Il nastro della cassa con sopra le confezioni che si stanno per ordinare, e sotto ognuna la sua tessera. */
export function Belt({ lines, columns, half, children }: BeltProps) {
  return (
    <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3 low:gap-2">
      <Tile className="p-2">
        <Picture className={cn('h-full', half ? '[--belt:44px] low:[--belt:30px]' : '[--belt:64px] low:[--belt:44px]')}>
          <span aria-hidden className="absolute inset-x-3 bottom-3 h-(--belt) rounded-full bg-[linear-gradient(180deg,#4c5a70_0_46%,#2b374b_46%)] shadow-[0_5px_0_#16202f]">
            <span className="absolute inset-x-6.5 top-0 h-[46%] bg-[repeating-linear-gradient(100deg,transparent_0_34px,rgb(255_255_255/10%)_34px_38px)]" />
            {/* i rulli si stringono o si allargano appena, per finire con uno intero */}
            <span className={cn('absolute inset-x-5 h-4.5 bg-[radial-gradient(circle_at_50%_9px,#8f9db3_0_4.5px,#5b6a82_4.5px_7px,transparent_7.5px)] bg-size-[40px_18px] [background-repeat:round_no-repeat]', half ? 'top-[48%] bg-size-[34px_18px] low:hidden' : 'top-[56%] low:top-[48%]')} />
          </span>
          <div className={cn('absolute inset-y-0 -inset-x-2 grid gap-3 low:gap-2', COLUMNS[columns])}>
            {lines.map(({ product }) => (
              <span key={product} className="relative">
                {/* la confezione sta sul nastro con la sua altezza, e se la finestra è bassa si rimpicciolisce. Una lunga, come gli spaghetti, non diventa più grande delle altre */}
                <Cutout
                  model={product} large={half ? undefined : true}
                  className="absolute bottom-[calc(var(--belt)*0.62+6px)] left-1/2 h-(--tall) w-[min(92%,calc(var(--tall)*1.35))] -translate-x-1/2 bg-bottom [--tall:min(264px,calc(100cqh-var(--belt)-6px))]"
                />
              </span>
            ))}
          </div>
        </Picture>
      </Tile>
      <ul className={cn('grid gap-3 low:gap-2', COLUMNS[columns])}>{children}</ul>
    </div>
  )
}
