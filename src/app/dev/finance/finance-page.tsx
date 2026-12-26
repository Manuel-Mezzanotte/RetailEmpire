'use client'

import { useState } from 'react'
import { createFakeRules } from '@/stand-in/rules'
import { createStudio, createWorld } from '@/stand-in/world'
import { Account, GameScreen, InBrowser, LanguageSwitch, Ledger } from '@/ui'

interface FinancePageProps { readonly show: 'full' | 'empty'; readonly page: 'account' | 'ledger' }

/** Si disegna solo nel browser, come `/dev/ui/shop`: le regole finte non hanno niente da dire al sito. */
export const FinancePage = (props: FinancePageProps) => <InBrowser><Finance {...props} /></InBrowser>

function Finance({ show, page }: FinancePageProps) {
  const [day, setDay] = useState<number | null>(null), [group, setGroup] = useState<string | null>(null)
  const [openWire] = useState(() => {
    const rules = createFakeRules()
    rules.show(show)
    return rules.openWire
  })
  return (
    <main className="h-full">
      <GameScreen game={{ ready: 'first-day' }} onStatus={() => {}} gamePage={page === 'account' ? <Account day={day} onDay={setDay} /> : <Ledger show={group} onShow={setGroup} />} createWorld={createWorld} createStudio={createStudio} openWire={openWire} />
      {/* gli esempi rispondono sempre allo stesso modo: che cosa si è chiesto si legge qui */}
      <div className="fixed bottom-2 left-2 flex items-center gap-3 rounded-xl bg-card p-2 shadow-lg"><LanguageSwitch /><output data-testid="asked">{page === 'account' ? day ?? 'oggi' : group ?? 'tutto'}</output></div>
    </main>
  )
}
