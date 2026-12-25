'use client'

import { useState } from 'react'
import type { Player } from '@/shared/account'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { report } from '../report'
import { SiteTrouble } from './account-form'
import { signOut, type Trouble } from './site'

interface MenuProps {
  readonly player: Player
  readonly onLeave: () => void
}

/** Il menu (SC-21, PA-14). Una voce compare quando arriva ciò che apre (SC-15). */
export function Menu({ player, onLeave }: MenuProps) {
  const { buttons } = useTexts(entry).account
  const [trouble, setTrouble] = useState<Trouble | null>(null), [leaving, setLeaving] = useState(false)

  async function leave(): Promise<void> {
    setTrouble(null)
    setLeaving(true)
    const reply = await signOut(player)
    setLeaving(false)
    if ('answer' in reply) onLeave()
    // in un'altra scheda è entrato un altro: qui si trova il suo menu
    else if (reply.trouble.no?.code === 'ACCOUNT_CHANGED') location.reload()
    else setTrouble(reply.trouble)
  }

  return (
    <nav className="flex flex-col gap-2">
      <Button tone="quiet" doing={leaving ? buttons.signingOut : null} onClick={() => { leave().catch(report) }} className="w-full">{buttons.signOut}</Button>
      <SiteTrouble trouble={trouble} />
    </nav>
  )
}
