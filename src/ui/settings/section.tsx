'use client'

import { useEffect, type ReactNode } from 'react'
import { entry } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { useMemory } from '../memory'
import { PageGuard } from '../parts/page-guard'
import { Tabs } from '../parts/tabs'
import { SoundsPage } from './sounds'

/** «Impostazioni» (SC-150): la pagina scelta nella cornice. `game` è «Partita», che la fa chi apre il gioco: qui dentro non si sa dei salvataggi. */
export function SettingsSection({ game }: { readonly game: ReactNode }) {
  const { memory } = useShop(), [{ page }] = useMemory(memory, 'settings')
  // l'ingranaggio apre sempre «Partita», qualunque pagina si fosse vista prima: è la strada per salvare e per tornare indietro
  useEffect(() => () => memory.keep('settings', { page: 'game' }), [memory])
  return <PageGuard key={page}>{page === 'game' ? game : <SoundsPage />}</PageGuard>
}

/** Le pagine delle impostazioni. */
export function SettingsTabs() {
  const { memory } = useShop(), [{ page }, keep] = useMemory(memory, 'settings'), { words } = useTexts(entry).settings
  return <Tabs label={words.pages} all={[{ id: 'game', name: words.game }, { id: 'sounds', name: words.sounds }]} chosen={page} onChoose={(id) => keep({ page: id })} />
}
