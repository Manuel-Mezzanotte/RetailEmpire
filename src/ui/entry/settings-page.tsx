'use client'

import { useState } from 'react'
import type { Player } from '@/shared/account'
import { bars } from '@/text'
import type { Saves } from '../game-page/saves'
import { useKeys } from '../keys'
import { useTexts } from '../language'
import { PageGuard } from '../parts/page-guard'
import { ControlsPage } from '../settings/controls'
import { GeneralPage } from '../settings/general'
import type { SettingsPage } from '../memory'
import { SettingsPageTabs } from '../settings/section'
import { SoundsPage } from '../settings/sounds'
import { sounds } from '../sounds'
import { AccountPage } from './account-page'
import { WidePage } from './wide-page'

/** Senza una partita «Partita» non c'è (SC-150). */
const PAGES = ['general', 'sounds', 'controls', 'account'] as const satisfies readonly SettingsPage[]

interface MenuSettingsProps {
  readonly player: Player
  readonly saves: Saves
  readonly onLeave: () => void
  /** Si è usciti dall'account, o lo si è eliminato. */
  readonly onOut: () => void
}

/** «Impostazioni», dal menu (SC-150): le stesse pagine che si trovano giocando, e si comincia da «Gioco». */
export function MenuSettingsPage({ player, saves, onLeave, onOut }: MenuSettingsProps) {
  const { settings } = useTexts(bars).sections.buttons, [page, setPage] = useState<(typeof PAGES)[number]>('general')
  // prima risponde una domanda aperta nella pagina, poi si torna al menu (SC-165)
  useKeys('panel', ({ key }) => {
    if (key !== 'Escape') return false
    onLeave()
    return true
  })
  return (
    <WidePage title={settings} onLeave={onLeave} pages={<SettingsPageTabs pages={PAGES} chosen={page} onChoose={(next) => setPage(PAGES.find((one) => one === next) ?? 'general')} />}>
      <div className="min-h-0">
        <PageGuard key={page}>{{ general: <GeneralPage />, sounds: <SoundsPage sounds={sounds} />, controls: <ControlsPage />, account: <AccountPage player={player} saves={saves} onOut={onOut} /> }[page]}</PageGuard>
      </div>
    </WidePage>
  )
}
