'use client'

import { cn } from 'cn'
import { Package, ReceiptText, Wrench, X, type LucideIcon } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import type { Id } from '@/shared/basics'
import type { TaskItem, TasksPage } from '@/shared/pages/tasks'
import { bars } from '@/text'
import { useLanguage, useTexts } from '../language'
import { IconButton, leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import type { Point } from './controls'
import { Miniature } from './miniature'
import { usePage, useShop } from './shop'
import { movedTo, placeOf } from './task-order'

/** Quanto è larga una figurina, e quanto ne dista l'inizio della prossima (SC-231): undici stanno in 480. */
const SIZE = 40, STEP = 44
/** Di quanti punti ci si deve spostare perché sia un trascinamento, e non un clic con la mano poco ferma. */
const FIRM = 5
/** Il segno del lavoro, nell'angolo: chi monta usa una chiave, chi serve fa uno scontrino, tutti gli altri portano merce. */
export const TASK_SIGNS: Partial<Record<TaskItem['work'], LucideIcon>> = { build: Wrench, serve: ReceiptText }

/**
 * La lista dei lavori (SC-231): una fila di figurine sopra la barra in basso, solo se qualcosa aspetta. Un clic lo fa subito, la ✕ lo toglie,
 * trascinando si cambia l'ordine. Quando un lavoro finisce la sua figurina se ne va, e le altre scorrono.
 */
export function TaskList() {
  const page = usePage<TasksPage>(useShop(), { page: 'tasks' })
  return page && page.tasks.length > 1 && <Row tasks={page.tasks} />
}

function Row({ tasks }: { readonly tasks: readonly TaskItem[] }) {
  const { controls } = useShop(), { words } = useTexts(bars).tasks, [over, setOver] = useState<Id | null>(null)
  // l'ordine appena scelto si vede subito, e vale finché dalle regole non arriva una lista nuova
  const [known, setKnown] = useState(tasks), [wanted, setWanted] = useState<readonly Id[] | null>(null)
  const [drag, setDrag] = useState<{ readonly id: Id; readonly x: number } | null>(null), press = useRef<{ readonly id: Id; readonly from: number; moved: boolean } | null>(null)
  if (known !== tasks) {
    setKnown(tasks)
    setWanted(null)
  }
  const order = wanted ?? tasks.map(({ id }) => id), serving = tasks.find(({ work }) => work === 'serve')?.id ?? null
  const dragged = drag && order.includes(drag.id) ? drag : null, shown = dragged ? movedTo(order, dragged.id, dragged.x / STEP, serving) : order

  const sort = (id: Id, next: readonly Id[], at: Point): void => {
    if (next.join() === order.join()) return
    setWanted(next)
    controls.give({ do: 'owner.sort', task: id, before: placeOf(next, id) }, at, (done) => { if (!done) setWanted(null) })
  }
  const down = (id: Id) => (event: PointerEvent<HTMLButtonElement>): void => { if (event.button === 0) press.current = { id, from: event.clientX, moved: false } }
  const move = (event: PointerEvent<HTMLButtonElement>): void => {
    const now = press.current
    // «Servi» non si trascina: sta sempre per ultimo (PA-34)
    if (!now || now.id === serving) return
    const by = event.clientX - now.from
    if (!now.moved && Math.abs(by) < FIRM) return
    // da qui in poi il mouse è suo, anche se va più svelto della figurina
    if (!now.moved) event.currentTarget.setPointerCapture(event.pointerId)
    now.moved = true
    setDrag({ id: now.id, x: order.indexOf(now.id) * STEP + by })
  }
  const up = (event: PointerEvent<HTMLButtonElement>): void => {
    if (dragged && press.current?.moved) sort(dragged.id, shown, middleOf(event.currentTarget))
    setDrag(null)
  }
  // nel mezzo; nelle finestre strette, se è lunga, si ferma prima della scheda, che ci sia o no: aprendola non si muove (2 × (scheda + margini) = 908)
  const wide = tasks.length * STEP - (STEP - SIZE)
  return (
    <ul aria-label={words.list} className="relative h-10 shrink-0 select-none" style={{ width: wide, marginRight: `max(0px, ${wide + 908}px - 100vw)` }}>
      {tasks.map((task) => {
        const { id } = task, at = shown.indexOf(id), isDragged = dragged?.id === id
        return (
          <li
            key={id}
            value={at + 1}
            onPointerEnter={() => setOver(id)}
            onPointerLeave={() => setOver((now) => (now === id ? null : now))}
            onFocus={({ target }) => { if (target.matches(':focus-visible')) setOver(id) }}
            onBlur={() => setOver((now) => (now === id ? null : now))}
            style={{ translate: isDragged ? Math.max(-SIZE / 4, Math.min(dragged.x, tasks.length * STEP - SIZE)) : at * STEP }}
            className={cn('absolute top-0 left-0 size-10 opacity-100 starting:opacity-0', isDragged ? 'z-10' : 'transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none')}
          >
            <Tile
              task={task} isFirst={at === 0} isFixed={id === serving} isDragged={isDragged}
              onDown={down(id)} onMove={move} onUp={up}
              onCancel={() => { press.current = null; setDrag(null) }}
              onNow={(button) => {
                // chi ha appena trascinato non ha cliccato
                if (press.current?.moved) press.current = null
                else sort(id, [id, ...order.filter((one) => one !== id)], middleOf(button))
              }}
            />
            {over === id && !dragged && <Tag task={task} isLeft={at < tasks.length / 2} onDrop={(button) => controls.give({ do: 'owner.drop', task: id }, middleOf(button))} />}
          </li>
        )
      })}
    </ul>
  )
}

interface TileProps {
  readonly task: TaskItem
  /** Quello in corso: ha il bordo più spesso, che si vede anche senza il colore (AS-30). */
  readonly isFirst: boolean
  readonly isFixed: boolean
  readonly isDragged: boolean
  readonly onDown: (event: PointerEvent<HTMLButtonElement>) => void
  readonly onMove: (event: PointerEvent<HTMLButtonElement>) => void
  readonly onUp: (event: PointerEvent<HTMLButtonElement>) => void
  readonly onCancel: () => void
  readonly onNow: (button: HTMLElement) => void
}
const PICTURE = 'size-full rounded-[9px] text-muted-foreground'
/** Una figurina: la miniatura di ciò su cui si lavora, e in un angolo il segno del lavoro. */
function Tile({ task, isFirst, isFixed, isDragged, onDown, onMove, onUp, onCancel, onNow }: TileProps) {
  const { words } = useTexts(bars).tasks, { work, on } = task, sign = TASK_SIGNS[work] ?? Package
  // finché la miniatura non arriva, o se adesso non c'è niente da portare, il segno del lavoro sta anche in mezzo: vuota sembrerebbe rotta
  const picture = <Icon of={sign} size={22} />
  return (
    <div className={cn('relative size-10 transition-[scale] duration-150', isDragged && 'scale-110')}>
      <button
        type="button"
        aria-label={words.task(task)}
        aria-current={isFirst || undefined}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
        onClick={(event) => {
          leaveAfterClick(event)
          onNow(event.currentTarget)
        }}
        className={cn(
          'press block size-10 touch-none rounded-xl p-0.75 [--thick:4px]',
          // un bordo scuro e non il giallo, che vuol dire «scelto»: questo è solo il primo della fila
          isFirst && 'shadow-[0_0_0_3px_var(--color-foreground)] hover:shadow-[0_0_0_3px_var(--color-foreground)]',
          isFixed ? 'cursor-pointer' : isDragged ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        {on ? <Miniature model={'product' in on ? on.product : on.model} className={PICTURE} instead={picture} /> : <span className={cn('grid place-items-center bg-muted', PICTURE)}>{picture}</span>}
      </button>
      <span className="pointer-events-none absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-md bg-foreground text-white"><Icon of={sign} size={13} bold /></span>
    </div>
  )
}

/**
 * Il nome e la ✕, appena più in alto. La ✕ sta proprio sopra la figurina, così ci si arriva andando su diritti, senza passare su un'altra; il
 * nome va verso il mezzo della fila.
 */
function Tag({ task, isLeft, onDrop }: { readonly task: TaskItem; readonly isLeft: boolean; readonly onDrop: (button: HTMLElement) => void }) {
  const { words } = useTexts(bars).tasks, language = useLanguage(), box = useRef<HTMLDivElement>(null)
  return (
    // il vuoto fra la figurina e la scritta è suo: attraversandolo la scritta non sparisce
    <div className={cn('absolute bottom-full pb-2.5', isLeft ? 'left-0' : 'right-0')}>
      <div ref={box} lang={language} className={cn('on-bar flex w-max items-center gap-2 rounded-[13px] p-1 pb-1.5 font-semibold', isLeft ? 'pr-3.5' : 'flex-row-reverse pl-3.5')}>
        <IconButton icon={X} label={words.drop} onClick={() => { if (box.current) onDrop(box.current) }} className="size-8 rounded-[10px] [--thick:4px] low:size-8" />
        {words.task(task)}
      </div>
    </div>
  )
}

function middleOf(thing: HTMLElement): Point {
  const { left, top, width } = thing.getBoundingClientRect()
  return { x: left + width / 2, y: top }
}
