'use client'

import type { ComponentProps } from 'react'
import { createStudio, createWorld } from '@/stand-in/world'
import { EntryScreen } from '@/ui'

export function EntryPage({ player }: Pick<ComponentProps<typeof EntryScreen>, 'player'>) {
  return <EntryScreen player={player} createWorld={createWorld} createStudio={createStudio} />
}
