'use client'

import { useState } from 'react'
import type { OpenWire } from '@/runtime/client'
import { createFakeRules } from '@/stand-in/rules'
import { createStudio, createWorld } from '@/stand-in/world'
import { Account, GameScreen, InBrowser, LanguageSwitch, Ledger, Prices } from '@/ui'

interface FinancePageProps { readonly show: 'full' | 'empty'; readonly page: 'account' | 'ledger' | 'prices'; readonly refuse: boolean }

/** Si disegna solo nel browser, come `/dev/ui/shop`: le regole finte non hanno niente da dire al sito. */
export const FinancePage = (props: FinancePageProps) => <InBrowser><Finance {...props} /></InBrowser>

function Finance({ show, page, refuse }: FinancePageProps) {
  const [day, setDay] = useState<number | null>(null), [group, setGroup] = useState<string | null>(null), [prices, setPrices] = useState<readonly string[]>([])
  const [openWire] = useState((): OpenWire => {
    const rules = createFakeRules()
    rules.show(show)
    if (refuse) rules.refuse({ code: 'price.range', min: 1, max: 1_600 })
    return (hear, broken) => {
      const wire = rules.openWire(hear, broken)
      return {
        ...wire,
        post(message, give) {
          if (message.kind === 'command' && message.command.do === 'price.set') {
            const { product, price } = message.command
            setPrices((before) => [...before, `${product} ${price}`])
          }
          wire.post(message, give)
        },
      }
    }
  })
  return (
    <main className="h-full">
      <GameScreen
        game={{ ready: 'first-day' }} onStatus={() => {}} createWorld={createWorld} createStudio={createStudio} openWire={openWire}
        gamePage={{ account: <Account day={day} onDay={setDay} />, ledger: <Ledger show={group} onShow={setGroup} />, prices: <Prices /> }[page]}
      />
      {/* gli esempi rispondono sempre allo stesso modo: che cosa si è chiesto si legge qui */}
      <div className="fixed bottom-2 left-2 flex items-center gap-3 rounded-xl bg-card p-2 shadow-lg">
        <LanguageSwitch /><output data-testid="asked">{{ account: day ?? 'oggi', ledger: group ?? 'tutto', prices: prices.join(', ') }[page]}</output>
      </div>
    </main>
  )
}
