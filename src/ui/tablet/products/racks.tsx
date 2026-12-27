'use client'

import { useState, type ReactNode } from 'react'
import { getFurniture } from '@/catalog'
import type { AssignPage } from '@/shared/pages/assign'
import type { DockPage } from '@/shared/pages/dock'
import type { Rack } from '@/shared/pages/stockroom'
import { finance, parts, tablet } from '@/text'
import { AssignList } from '../../cards/assign-list'
import { ShelfActions } from '../../cards/shelf-actions'
import { Shelves } from '../../cards/shelves'
import { ThingName } from '../../game/names'
import { usePage, useShop } from '../../game/shop'
import { useKeys } from '../../keys'
import { useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Button } from '../../parts/button'
import { Choices } from '../../parts/choice'
import { Scroller } from '../../parts/scroller'

interface ActionsProps {
  readonly rack: Rack
  /** I moduli scelti. */
  readonly shelves: readonly number[]
}

/** Gli scaffali del retro (SC-81), uno per uno: a sinistra i moduli al loro posto, a destra che cosa se ne può fare, come nella scheda. */
export function Racks({ racks }: { readonly racks: readonly Rack[] }) {
  const shop = useShop(), { memory } = shop, dock = usePage<DockPage>(shop, { page: 'dock' }), [{ modules }, keep] = useMemory(memory, 'products'), [first] = racks
  // finché non se ne sceglie uno, o se quello scelto è stato venduto, vale il primo, tutto intero
  const rack = racks.find(({ id }) => id === modules?.rack) ?? first, shelves = rack.id === modules?.rack ? modules.shelves : rack.shelves.map((_, index) => index + 1)
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <Scroller point={memory.point('racks')}>
        <ul className="grid grid-cols-2 items-start gap-between">
          {racks.map((one) => (
            <li key={one.id} className="flex flex-col gap-1.5">
              <h3 className="font-semibold"><ThingName of={one} /></h3>
              <Shelves model={getFurniture(one.model)} shelves={one.shelves} chosen={one === rack ? shelves : []} onChoose={(chosen) => keep({ modules: { rack: one.id, shelves: chosen } })} />
            </li>
          ))}
        </ul>
      </Scroller>
      <aside className="flex w-88 shrink-0 flex-col">
        {/* scelta un'altra cosa, l'elenco dei prodotti che si stava leggendo non è più il suo */}
        {/* i pulsanti compaiono già con ciò che aspetta allo scarico (ME-46): se no crescerebbero un attimo dopo */}
        {dock !== undefined && <Actions key={`${rack.id} ${shelves.join(' ')}`} rack={rack} dock={dock} shelves={shelves} />}
      </aside>
    </div>
  )
}

/** I pulsanti della scheda (SC-59), e «Portami lì» (SC-161). «Assegna prodotto» mette il suo elenco al loro posto (SC-61). */
function Actions({ rack, dock, shelves }: ActionsProps & { readonly dock: DockPage | null }) {
  const { controls } = useShop(), { goThere } = useTexts(finance).account.buttons, { stockroom } = useTexts(tablet).products.buttons
  const [step, setStep] = useState<'none' | 'assign' | 'assigned'>('none'), [byKeyboard, setByKeyboard] = useState(false)
  const actions = (
    <Panel
      bottom={(
        <div className="flex justify-end">
          <Button tone="quiet" size="small" onClick={() => controls.go({ to: 'card', of: rack.id, ...(shelves.length === 1 ? { shelf: shelves[0] } : {}) }, stockroom)}>{goThere}</Button>
        </div>
      )}
    >
      <h3 className="mb-2 font-semibold"><ThingName of={rack} /></h3>
      <ShelfActions
        page={rack} dock={dock} chosen={shelves} takesFocus={step === 'assigned' && byKeyboard}
        onAssign={() => {
          setByKeyboard(document.activeElement instanceof HTMLButtonElement)
          setStep('assign')
        }}
      />
    </Panel>
  )
  return step === 'assign' ? <Assigning rack={rack} shelves={shelves} onDone={() => setStep('assigned')}>{actions}</Assigning> : actions
}

interface AssigningProps extends ActionsProps {
  readonly onDone: () => void
  /** Che cosa si vede finché l'elenco non arriva: i pulsanti di prima. */
  readonly children: ReactNode
}
/** L'elenco dei prodotti che ci stanno, al posto dei pulsanti (SC-61). */
function Assigning({ rack, shelves, onDone, children }: AssigningProps) {
  const page = usePage<AssignPage>(useShop(), { page: 'assign', of: rack.id, shelves }), { cancel } = useTexts(parts).buttons
  // Esc toglie l'elenco, e un'altra volta chiude il tablet
  useKeys('confirm', ({ key }) => {
    if (key === 'Escape') onDone()
    return key === 'Escape'
  })
  return page ? <Panel bottom={<Choices other={{ text: cancel, onClick: onDone }} />}><AssignList page={page} from={rack} onDone={onDone} /></Panel> : children
}

/** Ciò che scorre, e in fondo i pulsanti che restano fermi (SC-172). */
function Panel({ children, bottom }: { readonly children: ReactNode; readonly bottom: ReactNode }) {
  return (
    <div className="flex max-h-full min-h-0 flex-col rounded-2xl border border-border bg-card p-4">
      <Scroller>{children}</Scroller>
      <footer className="mt-4 shrink-0 border-t border-border pt-4">{bottom}</footer>
    </div>
  )
}
