'use client'

import type { CheckoutPage } from '@/shared/pages/checkout'
import { cards } from '@/text'
import { CommandButton } from '../game/command-button'
import { useTexts } from '../language'
import { ButtonRow, OnIt } from './button-row'
import { Restock } from './shelf-actions'

/**
 * «Servi» e «Rifornisci» (SC-59). Il pulsante verde, che si preme anche con Invio, è la mossa che ci si aspetta: portare le buste se mancano,
 * perché senza non si serve nessuno (CL-160); sennò servire, se c'è la fila e non c'è nessuno.
 */
export function CheckoutActions({ page }: { readonly page: CheckoutPage }) {
  const { buttons, words } = useTexts(cards).checkout, { id, serves, waiting, shelves, can: { serve } } = page
  const needsBags = shelves.some(({ missing }) => missing), isWaited = !needsBags && waiting > 0
  return (
    <div className="flex flex-col gap-1.5">
      <ButtonRow why={serve} could={[]}>
        {(reason) => serves
          ? <OnIt isSmall>{words[serves]}</OnIt>
          : <CommandButton main={isWaited} tone={isWaited ? 'main' : 'quiet'} size="small" className="text-sm" command={{ do: 'owner.work', work: { kind: 'serve', station: id } }} can={serve} whyIn={reason}>{buttons.serve}</CommandButton>}
      </ButtonRow>
      <Restock page={page} chosen={shelves.map((_, index) => index + 1)} isMain={needsBags} />
    </div>
  )
}
