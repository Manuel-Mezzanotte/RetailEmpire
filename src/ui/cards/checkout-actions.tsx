'use client'

import { PackageOpen, ScanBarcode } from 'lucide-react'
import type { CheckoutPage } from '@/shared/pages/checkout'
import { cards } from '@/text'
import { useTexts } from '../language'
import { Actions, type Action } from './actions'
import { together } from './layout'
import { OnIt, OwnerButton } from './main-button'

/**
 * «Servi» e «Rifornisci» (SC-59). Il pulsante blu, che si preme anche con Invio, è la mossa che ci si aspetta: portare le buste se mancano,
 * perché senza non si serve nessuno (CL-160); sennò servire, se c'è la fila e non c'è nessuno. L'altro sta in fila con «Sposta».
 */
export function CheckoutActions({ page, move }: { readonly page: CheckoutPage; readonly move?: Action }) {
  const { checkout: { buttons, words }, thing } = useTexts(cards), { id, serves, waiting, coming, shelves, can } = page
  const needsBags = shelves.some(({ missing }) => missing), isWaited = !needsBags && waiting > 0
  const serve = { command: { do: 'owner.work', work: { kind: 'serve', station: id } }, can: can.serve } as const
  const restock = { command: { do: 'owner.work', work: { kind: 'restock', furniture: id, shelves: shelves.map((_, index) => index + 1) } }, can: together(shelves, 'restock') } as const
  return (
    <>
      {serves && <OnIt>{words[serves]}</OnIt>}
      {coming && <OnIt>{words.bringing}</OnIt>}
      {!serves && isWaited && <OwnerButton {...serve}>{buttons.serve}</OwnerButton>}
      {!coming && needsBags && <OwnerButton {...restock}>{thing.buttons.restock}</OwnerButton>}
      <Actions
        small
        all={[
          ...(serves || isWaited ? [] : [{ name: buttons.serve, icon: ScanBarcode, picture: null, can: serve.can, does: serve.command }]),
          ...(coming || needsBags ? [] : [{ name: thing.buttons.restock, icon: PackageOpen, picture: null, can: restock.can, does: restock.command }]),
          ...(move ? [move] : []),
        ]}
      />
    </>
  )
}
