'use client'

import { cn } from 'cn'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLanguage } from '../language'
import { leaveAfterClick } from './button'
import { Icon } from './icon'
import { Scroller, type Point } from './scroller'

export interface Column<Row> {
  readonly id: string
  readonly title: string
  readonly cell: (row: Row) => ReactNode
  /** Con che cosa si confrontano due righe. Una parola va dalla A, un numero dal più grande. */
  readonly order: (row: Row) => string | number
}
/** Quale colonna si è cliccata, e se la seconda volta: al contrario. */
export interface Sorting { readonly by: string; readonly back: boolean }

interface TableProps<Row> {
  readonly label: string
  readonly columns: readonly Column<Row>[]
  readonly rows: readonly Row[]
  readonly idOf: (row: Row) => string | number
  /** `null`: l'ordine in cui le righe arrivano dalle regole. */
  readonly sorting: Sorting | null
  readonly onSort: (sorting: Sorting | null) => void
  readonly point?: Point
}

/** Le righe insieme sono un riquadro bianco con gli angoli tondi (AS-27); il bordo lo hanno le caselle, perché i titoli restano fuori. */
const CELL = cn(
  'h-11 border-b border-border bg-card px-4 py-1.5 first:border-l last:border-r group-first/row:border-t',
  'group-first/row:first:rounded-tl-2xl group-first/row:last:rounded-tr-2xl group-last/row:first:rounded-bl-2xl group-last/row:last:rounded-br-2xl',
)

/** La prima riga resta dov'è. Copre anche il margine di `Scroller` sopra di lei, se no lì si vedrebbero passare le righe. */
const TITLE = 'sticky top-0 z-1 bg-background p-0 before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-background'

/** Una tabella che scorre con la prima riga ferma; cliccando il titolo di una colonna si ordina (SC-72). La terza volta torna com'era. */
export function Table<Row>({ label, columns, rows, idOf, sorting, onSort, point }: TableProps<Row>) {
  const language = useLanguage(), by = columns.find(({ id }) => id === sorting?.by), isNumber = (column: Column<Row>): boolean => rows.length > 0 && typeof column.order(rows[0]) === 'number'
  const compare = (one: Row, other: Row): number => {
    const [a, b] = [one, other].map((row) => by?.order(row) ?? 0)
    return (typeof a === 'string' ? a.localeCompare(String(b), language) : Number(b) - a) * (sorting?.back ? -1 : 1)
  }
  const next = (id: string): Sorting | null => (sorting?.by !== id ? { by: id, back: false } : sorting.back ? null : { by: id, back: true })
  return (
    <Scroller point={point}>
      <table aria-label={label} className="w-full border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            {columns.map((column) => {
              const chosen = column === by, up = isNumber(column) === !!sorting?.back
              return (
                <th key={column.id} scope="col" aria-sort={chosen ? (up ? 'ascending' : 'descending') : undefined} className={cn(TITLE, isNumber(column) && 'text-right')}>
                  <button
                    type="button"
                    className={cn('inline-flex min-h-9 cursor-pointer items-center gap-1 px-4 font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground', isNumber(column) && 'flex-row-reverse')}
                    onClick={(event) => {
                      leaveAfterClick(event)
                      onSort(next(column.id))
                    }}
                  >
                    {column.title}
                    {/* il posto della freccia c'è sempre: scegliendo una colonna le altre non si spostano */}
                    <span className={chosen ? undefined : 'invisible'}><Icon of={up ? ArrowUp : ArrowDown} size={14} /></span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {(by ? rows.toSorted(compare) : rows).map((row) => (
            <tr key={idOf(row)} className="group/row">
              {columns.map((column) => <td key={column.id} className={cn(CELL, isNumber(column) && 'text-right font-semibold tabular-nums')}>{column.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Scroller>
  )
}
