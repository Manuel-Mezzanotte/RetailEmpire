'use client'

import { finance } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { useMemory } from '../memory'
import { PageGuard } from '../parts/page-guard'
import { Tabs } from '../parts/tabs'
import { Account } from './account'
import { Ledger } from './ledger'

/** «Finanze» (SC-71): la pagina scelta nella cornice. Il giorno del conto e il reparto del registro restano quelli di prima (SC-14). */
export function FinanceSection() {
  const [{ page, day, show }, keep] = useMemory(useShop().memory, 'finance')
  return (
    <PageGuard key={page}>
      {{ account: <Account day={day} onDay={(next) => keep({ day: next })} />, ledger: <Ledger show={show} onShow={(next) => keep({ show: next })} /> }[page]}
    </PageGuard>
  )
}

/** Le pagine di «Finanze»: i soldi di un giorno, e ogni movimento. */
export function FinanceTabs() {
  const { controls, memory } = useShop(), [{ page }] = useMemory(memory, 'finance'), { words, account, ledger } = useTexts(finance)
  return (
    <Tabs
      label={words.pages}
      all={[{ id: 'account', name: account.words.title }, { id: 'ledger', name: ledger.words.title }]}
      chosen={page}
      onChoose={(id) => controls.go({ to: 'finance', at: { page: id } }, null)}
    />
  )
}
