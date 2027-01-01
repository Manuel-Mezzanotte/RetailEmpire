'use client'

import { parts } from '@/text'
import type { Subject } from '../game/controls'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { CustomerCard } from './customer-card'
import { DockCard } from './dock-card'
import { Frame } from './frame'
import { OwnerCard } from './owner-card'
import { ThingCard } from './thing-card'
import { SignCard } from './sign-card'
import { TruckCard } from './truck-card'
import { WallCard } from './wall-card'

/** La scheda di ciò che si è scelto nel negozio (SC-59). `shelf`: il ripiano su cui si è cliccato. */
export function CardOf({ of, shelf }: { readonly of: Subject; readonly shelf: number | null }) {
  if (typeof of === 'object') return 'wall' in of ? <WallCard of={of} /> : <CustomerCard of={of.person} />
  switch (of) {
    case 'dock': return <DockCard />
    case 'truck': return <TruckCard />
    case 'owner': return <OwnerCard />
    case 'sign': return <SignCard />
    default: return <ThingCard of={of} shelf={shelf} />
  }
}

/** Al posto di una scheda che si è rotta (SC-193): si chiude come le altre, e si può riprovare. */
export function BrokenCard({ of, onRetry }: { readonly of: Subject; readonly onRetry: () => void }) {
  const { words, buttons } = useTexts(parts)
  return <Frame of={of} name={words.pageBroken}><Button onClick={onRetry}>{buttons.retry}</Button></Frame>
}
