'use client'

import type { DockPage } from '@/shared/pages/dock'
import type { OwnerPage } from '@/shared/pages/owner'
import type { TruckPage } from '@/shared/pages/truck'
import { cards, parts } from '@/text'
import type { Subject } from '../game/controls'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Frame, useCardPage } from './frame'
import { Says } from './says'
import { ThingCard } from './thing-card'

/** La scheda di ciò che si è scelto nel negozio (SC-59). `shelf`: il ripiano su cui si è cliccato. */
export function CardOf({ of, shelf }: { readonly of: Subject; readonly shelf: number | null }) {
  switch (of) {
    case 'dock': case 'truck': case 'owner': return <OnlyOne of={of} />
    default: return <ThingCard of={of} shelf={shelf} />
  }
}

/** Una cosa che nel negozio è una sola: non ha un numero (SC-55). */
function OnlyOne({ of }: { readonly of: 'dock' | 'truck' | 'owner' }) {
  const page = useCardPage<DockPage | TruckPage | OwnerPage>({ page: of }), { [of]: { words: { name } } } = useTexts(cards)
  return page && <Frame of={of} name={name}><Says>{page.says}</Says></Frame>
}

/** Al posto di una scheda che si è rotta (SC-193): si chiude come le altre, e si può riprovare. */
export function BrokenCard({ of, onRetry }: { readonly of: Subject; readonly onRetry: () => void }) {
  const { words, buttons } = useTexts(parts)
  return <Frame of={of} name={words.pageBroken}><Button onClick={onRetry}>{buttons.retry}</Button></Frame>
}
