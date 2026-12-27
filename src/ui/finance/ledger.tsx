'use client'

import { Menu } from '@base-ui/react/menu'
import { ChevronDown } from 'lucide-react'
import { useRef } from 'react'
import { FURNITURE, nameOf } from '@/catalog'
import type { CatalogId, Cents, Time } from '@/shared/basics'
import type { MoneyKind } from '@/shared/money'
import type { LedgerPage } from '@/shared/pages/ledger'
import { dayOf } from '@/shared/slots'
import { finance, format } from '@/text'
import { ModelName } from '../game/names'
import { useLastPage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { useMemory } from '../memory'
import { Back, PageName } from '../parts/back'
import { Empty } from '../parts/empty'
import { Icon } from '../parts/icon'
import { Table, type Column } from '../parts/table'
import { groupName } from '../tablet/products/groups'

interface LedgerProps {
  /** Il reparto che si guarda, o `supplies` per i materiali. `null` è tutto. */
  readonly show: string | null
  readonly onShow: (show: string | null) => void
}

/** Una riga: un movimento, o il totale di una voce in uno dei giorni più vecchi, che non ha un'ora né un saldo. */
interface Line {
  readonly id: string
  readonly day: number
  readonly at: Time | null
  readonly kind: MoneyKind
  readonly thing: CatalogId | null
  readonly amount: Cents
  readonly after: Cents | null
}
const linesOf = ({ rows, days }: LedgerPage): Line[] => [
  // il numero si conta dal fondo: quando in cima ne arriva una nuova, le altre restano loro
  ...rows.map((row, i): Line => ({ ...row, id: `row ${rows.length - i}`, day: dayOf(row.at) })),
  ...days.flatMap(({ day, totals }) => totals.map(({ kind, amount }): Line => ({ id: `${day} ${kind}`, day, at: null, kind, thing: null, amount, after: null }))),
]

const isFurniture = (thing: CatalogId | null): thing is CatalogId => thing !== null && FURNITURE.some(({ id }) => id === thing)

/** «Registro» (SC-89): ogni movimento del saldo, dal più recente. Dei giorni più vecchi di sette resta il totale di ogni voce (SO-29). */
export function Ledger({ show, onShow }: LedgerProps) {
  const shop = useShop(), { page } = useLastPage<LedgerPage>(shop, show === null ? { page: 'ledger' } : { page: 'ledger', show }), language = useLanguage()
  const { words, ledger } = useTexts(finance), [{ ledger: sorting }, sort] = useMemory(shop.memory, 'tables'), { fullMoney, hour } = format[language]
  if (!page) return null
  const lines = linesOf(page)
  const nameIt = ({ kind, thing, at }: Line): string => (at === null ? ledger.totals.words[kind] : [ledger.moves.words[kind], thing && nameOf(thing)[language]].filter(Boolean).join(' · '))
  // il giorno e l'ora si confrontano come parole: stanno a sinistra, e cliccando il titolo si va dal più vecchio
  const columns: readonly Column<Line>[] = [
    { id: 'day', title: ledger.words.day, order: ({ day }) => String(day).padStart(6, '0'), cell: ({ day }) => words.day({ day }) },
    { id: 'hour', title: ledger.words.hour, order: ({ at }) => (at === null ? '' : hour(at)), cell: ({ at }) => (at === null ? <span className="text-muted-foreground">{ledger.words.wholeDay}</span> : hour(at)) },
    // il nome di un arredo porta alla sua pagina in «Costruisci» (SC-13); un pezzo di muro lì non ce l'ha, e resta scritto e basta
    { id: 'what', title: ledger.words.what, order: nameIt, cell: (line) => (isFurniture(line.thing) ? <>{ledger.moves.words[line.kind]} · <ModelName model={line.thing} /></> : nameIt(line)) },
    { id: 'amount', title: ledger.words.amount, order: ({ amount }) => amount, cell: ({ amount }) => fullMoney(amount) },
    { id: 'after', title: ledger.words.after, order: ({ after }) => after ?? -Infinity, cell: ({ after }) => after !== null && <span className="font-normal">{fullMoney(after)}</span> },
  ]
  return (
    <PageName value={ledger.words.title}>
      <div className="flex h-full flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-4 empty:hidden">
          <Back />
          {/* un reparto scelto può non avere più movimenti: il pulsante resta, se no non si tornerebbe a vedere tutto */}
          {(page.choices.length > 0 || show !== null) && <Show choices={page.choices} show={show} onShow={onShow} />}
        </header>
        {lines.length > 0
          ? <Table label={ledger.words.title} columns={columns} rows={lines} idOf={({ id }) => id} sorting={sorting} onSort={(next) => sort({ ledger: next })} point={shop.memory.point('ledger')} />
          : <Empty>{ledger.words.nothing}</Empty>}
      </div>
    </PageName>
  )
}

/** «Mostra: tutto»: un pulsante solo, che dice che cosa si sta guardando (SC-09). Cliccandolo si sceglie. */
function Show({ choices, show, onShow }: LedgerProps & Pick<LedgerPage, 'choices'>) {
  const { buttons, words } = useTexts(finance).ledger, language = useLanguage(), byKeyboard = useRef(false)
  return (
    <Menu.Root modal={false} onOpenChange={(open, { event }) => { if (open) byKeyboard.current = !(event instanceof MouseEvent) || event.detail === 0 }}>
      <Menu.Trigger className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-secondary px-4 py-1.5 font-semibold text-secondary-foreground transition-colors hover:bg-accent data-popup-open:bg-accent">
        {show === null ? buttons.showAll : buttons.show({ what: groupName(show, language) })}<Icon of={ChevronDown} size={16} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="start" className="z-50">
          {/* con il mouse, alla fine il pulsante non resta scelto: se no Spazio riaprirebbe l'elenco invece di fermare il tempo */}
          <Menu.Popup finalFocus={() => byKeyboard.current} className="min-w-(--anchor-width) rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            <Menu.RadioGroup value={show} onValueChange={(choice: string | null) => onShow(choice)}>
              {[null, ...choices].map((choice) => (
                <Menu.RadioItem key={choice} value={choice} closeOnClick className="flex min-h-9 cursor-pointer items-center rounded-lg px-3 outline-none data-checked:font-semibold data-highlighted:bg-accent">{choice === null ? words.all : groupName(choice, language)}</Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
