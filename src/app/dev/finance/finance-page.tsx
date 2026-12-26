'use client'

import { useState } from 'react'
import { createFakeRules } from '@/stand-in/rules'
import { createStudio, createWorld } from '@/stand-in/world'
import { Account, GameScreen, InBrowser, LanguageSwitch } from '@/ui'

/** Si disegna solo nel browser, come `/dev/ui/shop`: le regole finte non hanno niente da dire al sito. */
export const FinancePage = (props: { readonly show: 'full' | 'empty' }) => <InBrowser><Finance {...props} /></InBrowser>

function Finance({ show }: { readonly show: 'full' | 'empty' }) {
  const [day, setDay] = useState<number | null>(null)
  const [openWire] = useState(() => {
    const rules = createFakeRules()
    rules.show(show)
    return rules.openWire
  })
  return (
    <main className="h-full">
      <GameScreen game={{ ready: 'first-day' }} onStatus={() => {}} gamePage={<Account day={day} onDay={setDay} />} createWorld={createWorld} createStudio={createStudio} openWire={openWire} />
      {/* gli esempi sono sempre dello stesso giorno: quale si è chiesto si legge qui */}
      <div className="fixed bottom-2 left-2 flex items-center gap-3 rounded-xl bg-card p-2 shadow-lg"><LanguageSwitch /><output data-testid="day">{day ?? 'oggi'}</output></div>
    </main>
  )
}
