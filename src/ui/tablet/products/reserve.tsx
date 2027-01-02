'use client'

import { useRef } from 'react'
import { fits, FURNITURE, getGoods, isBuilt } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { Stock } from '@/shared/pages/stock'
import type { Reasons } from '@/shared/reasons'
import { format, sayReason, tablet } from '@/text'
import { Cutout } from '../../game/miniature'
import { useShop } from '../../game/shop'
import { useWanted } from '../../game/wanted'
import { useLanguage, useTexts } from '../../language'
import { usePageName } from '../../parts/back'
import { Button } from '../../parts/button'
import { FillBar } from '../../parts/fill-bar'
import { Picture } from '../../parts/picture'
import { Stepper } from '../../parts/stepper'
import { Tile } from '../../parts/tile'

interface Limits { readonly min: number; readonly max: number }
const same = (one: Limits, other: Limits): boolean => one.min === other.min && one.max === other.max

/** Di quanto cambia un numero con un clic: uno, se ce ne stanno pochi. Poi si arriva a una cifra tonda. */
const stepOf = (space: number): number => (space < 30 ? 1 : space < 200 ? 5 : 10)
const below = (value: number, step: number): number => (Math.ceil(value / step) - 1) * step
const above = (value: number, step: number): number => (Math.floor(value / step) + 1) * step

/** Lo scaffale del retro in cui può stare: dice di che posto si parla. */
const rackFor = (product: CatalogId): CatalogId | undefined => FURNITURE.find((model) => isBuilt(model) && model.category === 'stockroom' && fits(model, getGoods(product)))?.id

/**
 * «Scorta», nella pagina di un prodotto (SC-84): quanti ne restano, fra il minimo e il massimo che si scelgono qui (ME-68). Fra i due resta
 * sempre un collo (ME-69): chi ne muove uno fin lì sposta anche l'altro. Senza un modulo non si scelgono, e se ne assegna uno (SC-224).
 */
export function Reserve({ product, stock }: { readonly product: CatalogId; readonly stock: Stock }) {
  const { controls } = useShop(), from = usePageName(), language = useLanguage(), { count } = format[language], { buttons, words } = useTexts(tablet).products
  const { have, space, module } = stock, { crate } = getGoods(product), step = stepOf(space), rack = rackFor(product)
  const [{ min, max }, want] = useWanted<Limits>({ min: stock.min, max: stock.max }, same)
  const ends = { min: { which: 'min', from: 0, to: Math.max(0, space - crate) }, max: { which: 'max', from: Math.min(crate, space), to: space } } as const
  const give = (limits: Limits, place: DOMRect): void => controls.give({ do: 'stock.limits', product, ...limits }, place, want(limits))
  return (
    <Tile className="grid shrink-0 grid-cols-[150px_minmax(0,1fr)] gap-4.5 p-2.25 pr-4 pb-3.75 short:grid-cols-[92px_minmax(0,1fr)] short:gap-3.5 short:pb-3 low:grid-cols-[78px_minmax(0,1fr)] low:gap-3 low:p-1.75 low:pr-3 low:pb-2.5">
      <Picture className="h-full">{rack && <Cutout model={rack} />}</Picture>
      <div className="grid min-w-0 gap-3.25 pt-1 short:gap-2 short:pt-0.5 low:gap-1.25 low:pt-0">
        <h3 className="strong text-lg leading-[1.15]">{words.reserve}</h3>
        {/* le due tacche sporgono un punto sopra e uno sotto la barra */}
        <p className="-my-px flex items-center gap-4 py-px leading-none whitespace-nowrap">
          <FillBar value={have} of={space} marks={module ? [min, max] : undefined} className="h-4 flex-1 low:h-3.25" />
          <span className="text-muted-foreground tabular-nums"><b className="strong text-xl leading-none text-foreground">{count(have)}</b> {words.outOf({ space })}</span>
        </p>
        {module ? (
          <div className="grid grid-cols-2 gap-3.5 low:gap-2.5">
            <Limit name={words.minimum} less={words.lessMinimum} more={words.moreMinimum} value={min} ends={ends.min} step={step} onChange={(to, place) => give({ min: to, max: Math.min(space, Math.max(max, to + crate)) }, place)} />
            <Limit name={words.maximum} less={words.lessMaximum} more={words.moreMaximum} value={max} ends={ends.max} step={step} onChange={(to, place) => give({ min: Math.max(0, Math.min(min, to - crate)), max: to }, place)} />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[17px] leading-tight font-semibold text-warning">{words.noModule}</p>
            <Button onClick={() => controls.go({ to: 'products', at: { page: 'racks', assign: product, modules: null } }, from)}>{buttons.assignModule}</Button>
          </div>
        )}
      </div>
    </Tile>
  )
}

interface LimitProps {
  readonly name: string
  readonly less: string
  readonly more: string
  readonly value: number
  /** Fin dove può andare. In fondo il suo tasto si spegne, e lo dice. */
  readonly ends: Reasons['stock.range']
  readonly step: number
  /** `place`: sopra che cosa si legge il motivo, se le regole lo rifiutano. */
  readonly onChange: (to: number, place: DOMRect) => void
}
function Limit({ name, less, more, value, ends, step, onChange }: LimitProps) {
  const language = useLanguage(), box = useRef<HTMLDivElement>(null), why = sayReason({ code: 'stock.range', ...ends }, language)
  const go = (to: number): void => { if (box.current) onChange(Math.min(ends.to, Math.max(ends.from, to)), box.current.getBoundingClientRect()) }
  return (
    <div ref={box} role="group" aria-label={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.25 text-[17px] font-semibold low:text-base">
      <span>{name}</span>
      <Stepper
        size="limit"
        less={{ label: less, onClick: () => go(below(value, step)), why: value <= ends.from ? why : null }}
        more={{ label: more, onClick: () => go(above(value, step)), why: value >= ends.to ? why : null }}
      >
        <b className="strong text-[26px] leading-none tracking-[-0.02em] tabular-nums low:text-[21px] low:leading-none">{format[language].count(value)}</b>
      </Stepper>
    </div>
  )
}
