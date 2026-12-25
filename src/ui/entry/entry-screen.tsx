'use client'

import { useEffect, useState } from 'react'
import type { Player } from '@/shared/account'
import type { NewGame } from '@/shared/envelopes'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { InBrowser } from '../parts/in-browser'
import { Problem } from '../parts/problem'
import { report } from '../report'
import { PATIENCE } from '../site'
import { Account } from './account'
import { rememberBeingHere } from './been-here'
import { CannotPlay } from './cannot-play'
import { Frame } from './frame'
import { Menu } from './menu'
import { NewGamePage } from './new-game'
import { Playing, type StandIns } from './playing'
import { whoIsIn } from './requests'

interface EntryScreenProps extends StandIns {
  /** Chi è già collegato quando si apre la pagina; `unreachable` se il sito non è riuscito a saperlo. */
  readonly player: Player | null | 'unreachable'
}

/** Il gioco, in un indirizzo solo: chi non è dentro si registra o entra, chi è dentro trova il menu, e da lì una partita. */
export function EntryScreen({ player: arrived, ...standIns }: EntryScreenProps) {
  const [player, setPlayer] = useState(arrived === 'unreachable' ? null : arrived), [place, setPlace] = useState<'menu' | 'newGame' | NewGame>('menu')
  const playing = typeof place === 'object'

  // Si chiede se dentro c'è ancora lui appena si apre la pagina, e ogni volta che ci si torna da un'altra scheda: intanto l'accesso può essere
  // finito, o può essere entrato un altro. E l'accesso si allunga (PA-09): la pagina, mentre si prepara sul sito, non può farlo.
  useEffect(() => {
    if (!player || playing) return
    rememberBeingHere()
    const check = () => {
      if (document.hidden) return
      whoIsIn(player)(AbortSignal.timeout(PATIENCE)).then((who) => {
        if (who === 'another') location.reload()
        if (who === 'nobody') {
          setPlayer(null)
          setPlace('menu')
        }
      }).catch(report)
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [player, playing])

  if (player && playing) return <Playing start={place} onLeave={() => setPlace('menu')} {...standIns} />
  return (
    <>
      {player && place === 'newGame'
        ? <NewGamePage onCreate={setPlace} onLeave={() => setPlace('menu')} createStudio={standIns.createStudio} />
        : (
          <Frame>
            <InBrowser>
              {arrived === 'unreachable' ? <Unreachable /> : player ? <Menu player={player} onNewGame={() => setPlace('newGame')} onLeave={() => setPlayer(null)} /> : <Account onEnter={setPlayer} />}
            </InBrowser>
          </Frame>
        )}
      <InBrowser><CannotPlay /></InBrowser>
    </>
  )
}

/** Il sito c'è, ma il suo database non risponde: non si sa nemmeno se si è collegati. */
function Unreachable() {
  const { words, buttons } = useTexts(parts)
  return (
    <div className="flex flex-col items-start gap-3">
      <Problem>{words.noAnswer}</Problem>
      <Button onClick={() => location.reload()}>{buttons.retry}</Button>
    </div>
  )
}
