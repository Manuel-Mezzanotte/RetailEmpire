'use client'

import type { OwnerPage } from '@/shared/pages/owner'
import { cards } from '@/text'
import { CommandButton } from '../game/command-button'
import { useTexts } from '../language'
import { Frame, useCardPage } from './frame'
import { GoodsLine } from './goods-line'
import { Says } from './says'

/** La scheda di chi gioca (SC-59): che cosa sta facendo, che cosa ha in mano, e come si ferma. */
export function OwnerCard() {
  const page = useCardPage<OwnerPage>({ page: 'owner' }), { buttons, words } = useTexts(cards).owner
  if (!page) return null
  const { can, holds } = page, isIdle = can.stop?.code === 'impossible'
  return (
    <Frame
      of="owner" name={words.name}
      // «Fermati» sta a sinistra e «Rimetti a posto» a destra: uno compare quando l'altro se ne va, e mai sotto lo stesso clic
      bottom={!(isIdle && can.putBack?.code === 'impossible') && (
        <div className="flex min-h-9 flex-wrap gap-2">
          <CommandButton tone="quiet" command={{ do: 'owner.stop' }} can={can.stop}>{buttons.stop}</CommandButton>
          <span className="ml-auto inline-flex"><CommandButton main={isIdle} tone={isIdle ? 'main' : 'quiet'} command={{ do: 'owner.work', work: { kind: 'putBack' } }} can={can.putBack}>{buttons.putBack}</CommandButton></span>
        </div>
      )}
    >
      <div className="flex flex-col gap-3">
        {/* con «Fermati» a metà di uno scontrino la frase si allunga: il suo posto c'è già (PA-33) */}
        <Says could={page.says.code === 'owner.serve' ? [{ ...page.says, code: 'owner.finishing' }] : []}>{page.says}</Says>
        <div>
          <p className="pb-1 text-sm text-muted-foreground">{words.holding}</p>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {holds.map(({ product, units }) => <GoodsLine key={product} product={product} units={units} />)}
            {/* a mani vuote la riga resta: chi va e viene con i colli non fa saltare la scheda */}
            {holds.length === 0 && <li className="flex min-h-14 items-center px-3 text-muted-foreground">{words.nothing}</li>}
          </ul>
        </div>
      </div>
    </Frame>
  )
}
