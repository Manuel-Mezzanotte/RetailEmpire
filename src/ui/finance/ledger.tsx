'use client'

import { Menu } from '@base-ui/react/menu'
import { cn } from 'cn'
import { Check, ChevronDown, ChevronUp, LandPlot, PaintRoller, ReceiptText } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { FURNITURE, LEDGER_DAYS, nameOf } from '@/catalog'
import type { CatalogId, Cents } from '@/shared/basics'
import type { LedgerPage } from '@/shared/pages/ledger'
import { finance, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ModelName } from '../game/names'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Back, PageName } from '../parts/back'
import { leaveAfterClick } from '../parts/button'
import { Icon } from '../parts/icon'
import { Photo, Picture } from '../parts/picture'
import { Scroller } from '../parts/scroller'
import { Tile } from '../parts/tile'
import { groupName } from '../tablet/products/groups'
import { byDay, type Move } from './moves'

interface LedgerProps {
  /** Il reparto che si guarda, o `supplies` per i materiali. `null` è tutto. */
  readonly show: string | null
  readonly onShow: (show: string | null) => void
}

/** «Registro» (SC-89): ogni movimento del saldo, dal più recente, sotto il nome del giorno. Dei giorni più vecchi di sette resta il totale di ogni voce (SO-29). */
export function Ledger({ show, onShow }: LedgerProps) {
  const shop = useShop(), { page } = useLastPage<LedgerPage>(shop, show === null ? { page: 'ledger' } : { page: 'ledger', show }), { words, ledger } = useTexts(finance), language = useLanguage()
  if (!page) return null
  const [today, ...others] = byDay(page)
  return (
    <PageName value={ledger.words.title}>
      <div className="flex h-full flex-col gap-3.5 low:gap-2.5">
        <div className="empty:hidden"><Back /></div>
        <dl className="grid shrink-0 grid-cols-3 gap-3.5 low:gap-2.5">
          {([['gained', today.gained], ['spent', today.spent], ['difference', today.gained + today.spent]] as const).map(([name, cents]) => (
            <Tile key={name} money={name === 'gained' ? 'gain' : name === 'spent' ? 'loss' : undefined} className="flex items-center justify-between gap-2 px-5 pt-3.25 pb-3.75 text-lg font-semibold low:px-3.5 low:pt-2.25 low:pb-2.75 low:text-base">
              {/* con un reparto scelto la cifra è solo sua, e si dice; i margini fanno restare la tessera alta uguale */}
              <dt className="-my-2 leading-[1.2]">{ledger.words[name]}{show !== null && <span className="block text-base leading-[1.2] font-normal text-muted-foreground">{groupName(show, language)}</span>}</dt><dd><Amount cents={cents} className="text-[34px] leading-none tracking-[-0.03em] low:text-[25px]" /></dd>
            </Tile>
          ))}
        </dl>
        <Scroller point={shop.memory.point('ledger')}>
          <section aria-label={ledger.words.today(today)} className="mb-3.5">
            <Day name={ledger.words.today(today)}>
              {/* un reparto scelto può non avere più movimenti: il pulsante resta, se no non si tornerebbe a vedere tutto */}
              {(page.choices.length > 0 || show !== null) && <Show choices={page.choices} show={show} onShow={onShow} />}
            </Day>
            {today.moves.length > 0 ? <Moves moves={today.moves} /> : <p className="py-3 pl-1.5 text-lg text-muted-foreground">{ledger.words.nothing}</p>}
          </section>
          {others.map(({ day, moves, gained, spent }) => {
            // il giorno di una settimana fa ha lo stesso nome di oggi: da lì in poi c'è anche il numero
            const name = today.day - day < LEDGER_DAYS ? ledger.words.day({ day }) : words.day({ day })
            return (
              <section key={day} aria-label={name} className="mb-3.5">
                <Day name={name}>{gained !== 0 && <Amount cents={gained} />}{spent !== 0 && <Amount cents={spent} />}</Day>
                <Moves moves={moves} />
              </section>
            )
          })}
        </Scroller>
      </div>
    </PageName>
  )
}
/** Il nome del giorno, e a destra quanto è entrato e uscito: di oggi si legge già in alto. */
const Day = ({ name, children }: { readonly name: string; readonly children: ReactNode }) => (
  <header className="mb-2.5 flex min-h-9.5 items-center gap-4.5 px-1.5 text-[19px] low:mb-1.5"><h3 className="mr-auto font-semibold">{name}</h3>{children}</header>
)
const Moves = ({ moves }: { readonly moves: readonly Move[] }) => (
  <ul className="grid gap-2.5 low:gap-2">{moves.map((move) => <li key={move.id}>{move.rows.length > 1 ? <Receipts move={move} /> : <Tile money={sideOf(move.amount)} className={ROW}><Cells move={move} /></Tile>}</li>)}</ul>
)

const ROW = 'grid w-full grid-cols-[74px_minmax(0,1fr)_100px_150px_160px] items-center gap-4 pt-1.75 pr-5 pb-2.25 pl-2 text-left text-[17px] leading-[1.2] font-normal low:grid-cols-[62px_minmax(0,1fr)_84px_120px_140px] low:gap-3 low:text-base'
const sideOf = (cents: Cents): 'gain' | 'loss' => (cents < 0 ? 'loss' : 'gain')

/** Gli scontrini vicini stanno in una riga sola: cliccandola si leggono uno per uno. */
function Receipts({ move }: { readonly move: Move }) {
  const [isOpen, setOpen] = useState(false), { words } = useTexts(finance).ledger, { hour } = format[useLanguage()]
  return (
    <>
      <button
        type="button" aria-expanded={isOpen}
        className={cn('press [--thick:4px]', move.amount < 0 ? '[--edge:var(--color-loss-edge)]' : '[--edge:var(--color-gain-edge)]', ROW)}
        onClick={(event) => {
          leaveAfterClick(event)
          setOpen(!isOpen)
        }}
      >
        <Cells move={move} isOpen={isOpen} />
      </button>
      {isOpen && (
        <ol aria-label={words.receipts({ receipts: move.rows.length })} className="mt-3 mb-1.5 columns-2 gap-10 rounded-[18px] bg-white/60 px-5 py-3 tabular-nums">
          {move.rows.map(({ at, amount, after }, i) => (
            <li key={move.rows.length - i} className="grid break-inside-avoid grid-cols-[64px_1fr_150px] items-baseline gap-4 py-1 text-right">
              <span className="text-left text-muted-foreground">{hour(at)}</span><Amount cents={amount} /><span className="text-muted-foreground">{words.left({ after })}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

/** Le caselle di una riga: l'immagine, che cos'è, l'ora, quanto, il saldo dopo. `isOpen`: ha dentro altre righe. */
function Cells({ move, isOpen }: { readonly move: Move; readonly isOpen?: boolean }) {
  const { words } = useTexts(finance).ledger, { hour } = format[useLanguage()], { at, amount, after } = move, { name, note } = useNames(move)
  return (
    <>
      <PictureOf move={move} />
      <span className="min-w-0">
        <b className="strong flex items-center gap-1.75 text-lg leading-[1.2]">{name}{isOpen !== undefined && <Icon of={isOpen ? ChevronUp : ChevronDown} size={19} bold />}</b>
        {note && <span className="block text-muted-foreground">{note}</span>}
      </span>
      <span className="text-muted-foreground tabular-nums">{at !== null && hour(at)}</span>
      <Amount cents={amount} className="text-right text-[23px] low:text-xl" />
      <span className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{after !== null && words.left({ after })}</span>
    </>
  )
}

const isFurniture = (thing: CatalogId): boolean => FURNITURE.some(({ id }) => id === thing)
/** Che cos'è, e una parola in più: il nome di un arredo porta alla sua pagina in «Costruisci» (SC-13); un pezzo di muro lì non ce l'ha, e resta scritto e basta. */
function useNames({ kind, thing, order, at, rows }: Move): { readonly name: ReactNode; readonly note: string | null } {
  const { totals, moves, words } = useTexts(finance).ledger, language = useLanguage()
  if (at === null) return { name: totals.words[kind], note: words.wholeDay }
  if (kind === 'sale') return { name: words.receipts({ receipts: rows.length }), note: rows.length > 1 ? words.from({ at: rows[rows.length - 1].at }) : null }
  if (order !== null) return { name: words.order, note: words.ordered(order) }
  if (thing === null) return { name: moves.words[kind], note: null }
  if (isFurniture(thing)) return { name: <ModelName model={thing} />, note: kind === 'resale' ? words.sold : words.bought }
  return { name: nameOf(thing)[language], note: kind === 'resale' ? words.removed : words.built }
}
/** Un arredo ha la sua miniatura, un ordine il camion; ciò che non è una cosa ha un'icona. */
function PictureOf({ move: { kind, thing } }: { readonly move: Move }) {
  const size = 'h-13 low:h-10.5'
  if (thing !== null) return <Miniature model={thing} className={size} />
  return <Picture className={size}>{kind === 'goods' ? <Photo of="truck" /> : <Icon of={kind === 'sale' ? ReceiptText : kind === 'land' ? LandPlot : PaintRoller} size={30} />}</Picture>
}

/** «Mostra tutto»: un pulsante solo, che dice che cosa si sta guardando (SC-09). Cliccandolo si sceglie. */
function Show({ choices, show, onShow }: LedgerProps & Pick<LedgerPage, 'choices'>) {
  const { buttons, words } = useTexts(finance).ledger, language = useLanguage(), byKeyboard = useRef(false)
  return (
    <Menu.Root modal={false} onOpenChange={(open, { event }) => { if (open) byKeyboard.current = !(event instanceof MouseEvent) || event.detail === 0 }}>
      <Menu.Trigger className="press inline-flex h-9.5 items-center gap-1.75 rounded-xl px-3.25 text-base [--thick:5px]">
        <span>{show === null ? buttons.showAll : buttons.show({ what: groupName(show, language) })}</span><Icon of={ChevronDown} size={18} bold />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={9} align="end" className="z-50">
          {/* con il mouse, alla fine il pulsante non resta scelto: se no Spazio riaprirebbe l'elenco invece di fermare il tempo */}
          <Menu.Popup finalFocus={() => byKeyboard.current} className="tile scrolls max-h-(--available-height) min-w-(--anchor-width) p-1.5 shadow-[0_4px_0_var(--color-edge),0_14px_26px_rgb(20_40_70/28%)] outline-none">
            <Menu.RadioGroup value={show} onValueChange={(choice: string | null) => onShow(choice)}>
              {[null, ...choices].map((choice) => (
                <Menu.RadioItem key={choice} value={choice} closeOnClick className="flex h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-semibold outline-none data-checked:bg-chosen data-checked:text-chosen-foreground data-highlighted:not-data-checked:bg-muted">
                  <span className="mr-auto">{choice === null ? words.all : groupName(choice, language)}</span><Menu.RadioItemIndicator><Icon of={Check} size={17} bold /></Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
