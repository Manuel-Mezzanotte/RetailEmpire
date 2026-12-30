'use client'

import { useEffect, type ReactNode } from 'react'
import { entry } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { useMemory } from '../memory'
import { PageGuard } from '../parts/page-guard'
import { Tabs } from '../parts/tabs'
import { ControlsPage } from './controls'
import { GeneralPage } from './general'
import { SoundsPage } from './sounds'

/** Le pagine di «Impostazioni» (SC-150), nel loro ordine: «Partita», «Gioco», «Suoni», «Comandi», «Account». */
export const SETTINGS_PAGES = ['game', 'general', 'sounds', 'controls', 'account'] as const
export type SettingsPage = (typeof SETTINGS_PAGES)[number]

interface SettingsSectionProps {
  /** «Partita» e «Account» le fa chi apre il gioco: qui dentro non si sa né dei salvataggi né di chi gioca. */
  readonly game: ReactNode
  readonly account?: ReactNode
}
/** «Impostazioni» mentre si gioca: la pagina scelta nella cornice. */
export function SettingsSection({ game, account }: SettingsSectionProps) {
  const { memory, sounds } = useShop(), [{ page }] = useMemory(memory, 'settings')
  // l'ingranaggio apre sempre «Partita», qualunque pagina si fosse vista prima: è la strada per salvare e per tornare indietro
  useEffect(() => () => memory.keep('settings', { page: 'game' }), [memory])
  return <PageGuard key={page}>{{ game, general: <GeneralPage />, sounds: <SoundsPage sounds={sounds} />, controls: <ControlsPage />, account }[page]}</PageGuard>
}

/** Le voci in cima al tablet. `account`: se chi apre il gioco ha dato la sua pagina. */
export function SettingsTabs({ account }: { readonly account: boolean }) {
  const { memory } = useShop(), [{ page }, keep] = useMemory(memory, 'settings')
  return <SettingsPageTabs pages={account ? SETTINGS_PAGES : SETTINGS_PAGES.filter((one) => one !== 'account')} chosen={page} onChoose={(id) => keep({ page: id })} />
}

interface SettingsPageTabsProps {
  /** Dal menu «Partita» non c'è (SC-150). */
  readonly pages: readonly SettingsPage[]
  readonly chosen: SettingsPage
  readonly onChoose: (page: SettingsPage) => void
}
/** Le stesse voci senza un negozio aperto: dal menu la pagina scelta la ricorda chi le mette. */
export function SettingsPageTabs({ pages, chosen, onChoose }: SettingsPageTabsProps) {
  const { words } = useTexts(entry).settings
  return <Tabs label={words.pages} all={pages.map((id) => ({ id, name: words[id] }))} chosen={chosen} onChoose={onChoose} />
}
