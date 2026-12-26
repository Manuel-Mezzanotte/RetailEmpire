'use client'

import { cn } from 'cn'
import { nameOf } from '@/catalog'
import type { DockPage, DockSpot } from '@/shared/pages/dock'
import type { Reason } from '@/shared/reasons'
import { cards, format } from '@/text'
import { CommandButton } from '../game/command-button'
import { Miniature } from '../game/miniature'
import { useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Button } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { RoomLeft } from '../parts/room-left'
import { ButtonRow, OnIt } from './button-row'
import { Frame, useCardPage } from './frame'
import { Says } from './says'

/** Perché «Porta in magazzino» potrebbe spegnersi: lo scarico si svuota, o ciò che resta non ha un posto. I pezzi qui sono solo una lunghezza. */
const COULD_NOT_STORE: readonly Reason[] = [{ code: 'store.nothing' }, { code: 'takeBack.noRoom', units: 999 }]

/** La scheda dello scarico (SC-59): i suoi posti, uno per uno, quanto ne resta in magazzino, e che cosa si può fare. */
export function DockCard() {
  const page = useCardPage<DockPage>({ page: 'dock' }), { buttons, words } = useTexts(cards).dock, { controls, memory } = useShop()
  const addRack = (): void => {
    memory.keep('build', { category: 'stockroom', search: '', first: 0, of: null })
    controls.openTablet('build')
  }
  // senza uno scaffale nel retro non c'è altro da fare: allora è lui il pulsante principale, e lo preme anche Invio (SC-165)
  const isFirst = page?.room.space === 0
  useKeys('panel', (event) => enterPresses(event, isFirst ? { text: buttons.addRack, onClick: addRack } : undefined))
  if (!page) return null
  return (
    <Frame
      of="dock" name={words.name}
      bottom={(
        <div className="flex flex-col gap-1.5">
          <ButtonRow why={page.can.store} could={COULD_NOT_STORE}>
            {(reason) => page.coming ? <OnIt>{words.storing}</OnIt> : <CommandButton main command={{ do: 'owner.work', work: { kind: 'store' } }} can={page.can.store} whyIn={reason}>{buttons.store}</CommandButton>}
          </ButtonRow>
          {/* quando lo spazio manca, o sta per mancare, si va dritti dove si compra (SC-162) */}
          <Button tone={isFirst ? 'main' : 'quiet'} onClick={addRack}>{buttons.addRack}</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-3">
        <Says>{page.says}</Says>
        {/* tre per riga e due file, come sul piazzale: la prima è quella più lontana */}
        <ol className="grid grid-cols-3 gap-1.5 [--picture:clamp(2.75rem,2.75rem+(100vh-620px)/10,4rem)]">{page.crates.map((crate, index) => <Spot key={index} crate={crate} />)}</ol>
        <div>
          {!isFirst && <p className="text-sm text-muted-foreground">{words.stockroom}</p>}
          <RoomLeft room={page.room} />
        </div>
      </div>
    </Frame>
  )
}

/** Un posto per un collo (ME-43): che cosa c'è e quanti pezzi, o «Libero». È alto uguale anche vuoto: portando via i colli non si sposta niente. */
function Spot({ crate }: { readonly crate: DockSpot | null }) {
  const { words } = useTexts(cards).dock, language = useLanguage(), look = 'flex min-h-[calc(var(--picture)+4rem)] min-w-0 flex-col items-center rounded-lg border p-1 text-center text-sm/tight'
  if (!crate) return <li className={cn(look, 'justify-center border-dashed border-input text-muted-foreground')}>{words.free}</li>
  return (
    <li className={cn(look, 'border-border bg-card')}>
      <Miniature model={crate.product} className="size-(--picture) shrink-0 bg-transparent" />
      <span className="my-auto max-w-full hyphens-auto wrap-break-word">{nameOf(crate.product)[language]}</span>
      <span className="font-semibold tabular-nums">{format[language].filled(crate.units, crate.holds)}</span>
    </li>
  )
}

