'use client'

import { useState } from 'react'
import { processWire } from '@/runtime/client'
import { fakeRules } from '@/stand-in/rules'
import { createWorld } from '@/stand-in/world'
import { Button, GameScreen, LanguageSwitch, type GameStatus } from '@/ui'

/** Il processo delle regole con dentro le partite pronte. */
const readyProcess = processWire(() => new Worker(new URL('../../ready/worker.ts', import.meta.url), { type: 'module', name: 'rules' }))

const say = (status: GameStatus | null): string => {
  switch (status?.is) {
    case undefined: return 'chiusa'
    case 'loading': return `${status.doing === 'download' ? 'scarico' : 'preparo'} ${status.done}`
    case 'open': return 'aperta'
    case 'cannotOpen': return `non si apre: ${status.why}`
    case 'stopped': return `si è fermata: ${status.message}`
  }
}

export function ShopPage({ realRules, realWorld }: { readonly realRules: boolean; readonly realWorld: boolean }) {
  const [status, setStatus] = useState<GameStatus | null>(null), [on, setOn] = useState(false)
  return (
    <main className="h-full">
      {on && <GameScreen game={{ ready: 'first-day' }} onStatus={setStatus} createWorld={realWorld ? undefined : createWorld} openWire={realRules ? readyProcess : fakeRules} />}
      <div className="fixed bottom-3 left-3 flex items-center gap-3 rounded-xl bg-card p-2 shadow-lg">
        <Button
          onClick={() => {
            setOn(!on)
            setStatus(null)
          }}
        >
          {on ? 'Chiudi il negozio' : 'Apri il negozio'}
        </Button>
        <LanguageSwitch />
        <output className="min-w-40 text-sm text-muted-foreground" data-testid="status">{say(status)}</output>
      </div>
    </main>
  )
}
