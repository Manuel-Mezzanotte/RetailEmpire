'use client'

import type { Player } from '@/shared/account'
import { entry, parts } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Problem } from '../parts/problem'
import { useSite } from '../site'
import { signOut } from './requests'

interface MenuProps {
  readonly player: Player
  readonly onNewGame: () => void
  readonly onLeave: () => void
}

/** Il menu (SC-21, PA-14). Una voce compare quando arriva ciò che apre (SC-15). */
export function Menu({ player, onNewGame, onLeave }: MenuProps) {
  const { newGame } = useTexts(entry).menu.buttons, { buttons } = useTexts(entry).account, { noAnswer } = useTexts(parts).words, site = useSite()
  // se in un'altra scheda è entrato un altro, qui si trova il suo menu
  const leave = () => site.ask(signOut(player), (answer) => (answer === 'out' ? onLeave() : location.reload()))
  return (
    <nav className="flex flex-col gap-2">
      <Button size="large" onClick={onNewGame} className="w-full">{newGame}</Button>
      {site.silent && <Problem>{noAnswer}</Problem>}
      <Button tone="quiet" doing={site.waiting ? buttons.signingOut : null} onClick={leave} className="w-full">{buttons.signOut}</Button>
    </nav>
  )
}
