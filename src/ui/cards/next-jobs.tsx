'use client'

import { Package, X } from 'lucide-react'
import { useRef } from 'react'
import { PAPER_BAGS, nameOf } from '@/catalog'
import type { TaskItem, TasksPage } from '@/shared/pages/tasks'
import { bars, cards } from '@/text'
import { Cutout } from '../game/miniature'
import { usePage, useShop } from '../game/shop'
import { TASK_SIGNS } from '../game/task-list'
import { useLanguage, useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { ShortName } from '../parts/product-tiles'
import { Corner, TileButton } from '../parts/tile'

/** Quante lettere stanno sotto una figurina, scritte larghe. */
const LONG = 7

/**
 * «Dopo»: i lavori che aspettano (SC-231), gli stessi sopra la barra in basso. Un clic lo fa subito, la ✕ lo toglie. Ha la sua pagina: quando
 * la lista cambia si ridisegna solo questa fila.
 */
export function NextJobs() {
  const shop = useShop(), page = usePage<TasksPage>(shop, { page: 'tasks' }), { words } = useTexts(cards).owner
  const [first, ...next] = page?.tasks ?? []
  if (!next.length) return null
  return (
    <div>
      <p className="flex items-baseline justify-between px-1.5 text-[19px] leading-tight"><b className="strong">{words.next}</b><span className="text-muted-foreground">{words.jobs({ jobs: next.length })}</span></p>
      {/* esce a destra fino al bordo della scheda: si vede che continua. Con la rotella scorre di lato */}
      <ul aria-label={words.next} onWheel={({ currentTarget, deltaY }) => { currentTarget.scrollLeft += deltaY }} className="-mr-2.5 flex gap-2.25 overflow-x-auto pt-2.5 pr-3.5 pb-2 [scrollbar-width:none] low:-mr-2">
        {next.map((task) => <Job key={task.id} task={task} before={first.id} />)}
      </ul>
    </div>
  )
}

/** Un lavoro: su che cosa, il segno di che lavoro è, e una parola. `before`: quello in corso, a cui passa davanti. */
function Job({ task, before }: { readonly task: TaskItem; readonly before: number }) {
  const { controls } = useShop(), { bar, card } = { bar: useTexts(bars).tasks.words, card: useTexts(cards).owner.words }, language = useLanguage(), { id, work, on } = task, box = useRef<HTMLLIElement>(null)
  const product = on && 'product' in on ? on.product : null, sign = TASK_SIGNS[work] ?? Package
  const name = work === 'build' ? card.build : work === 'serve' ? card.serve : product === PAPER_BAGS ? card.bags : product ? nameOf(product)[language] : bar.task(task)
  const at = (): DOMRect => box.current!.getBoundingClientRect()
  return (
    <li ref={box} className="relative w-18 shrink-0">
      <TileButton label={bar.task(task)} title={bar.task(task)} onClick={() => controls.give({ do: 'owner.sort', task: id, before }, at())} className="block w-full rounded-2xl p-1.5 pb-2 text-center [--thick:5px]">
        <Picture className="mb-1.75 h-13">{on ? <Cutout model={'product' in on ? on.product : on.model} /> : <Icon of={sign} size={26} />}<Corner icon={sign} className="right-0 bottom-0" /></Picture>
        <ShortName most={LONG} className="leading-none">{name}</ShortName>
      </TileButton>
      <button
        type="button" aria-label={`${bar.drop}: ${bar.task(task)}`} title={bar.drop}
        className="group absolute -top-2.5 -right-2.5 z-1 grid size-8 cursor-pointer place-items-center text-muted-foreground hover:text-loss"
        onClick={(event) => {
          leaveAfterClick(event)
          // tolto uno, sotto il puntatore scorre quello dopo: di un doppio clic vale solo il primo
          if (event.detail < 2) controls.give({ do: 'owner.drop', task: id }, at())
        }}
      >
        <span className="grid size-6.25 place-items-center rounded-[9px] bg-card shadow-[0_2px_0_var(--color-edge),0_0_0_1.5px_var(--color-rim)]"><Icon of={X} size={15} bold /></span>
      </button>
    </li>
  )
}
