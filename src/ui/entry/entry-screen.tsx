'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import type { Player } from '@/shared/account'
import type { Uuid } from '@/shared/saves'
import { parts } from '@/text'
import type { OpenedGame, WhyShut } from '../game-page/opening'
import { useSaves, type OpenSaves } from '../game-page/saves'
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
  /** Nelle pagine di sviluppo, il sito finto al posto dei salvataggi veri. */
  readonly openSaves?: OpenSaves
}

/** Il gioco, in un indirizzo solo: chi non è dentro si registra o entra, chi è dentro trova il menu, e da lì una partita. */
export function EntryScreen({ player: arrived, openSaves, ...standIns }: EntryScreenProps) {
  const [player, setPlayer] = useState(arrived === 'unreachable' ? null : arrived), [place, setPlace] = useState<'menu' | 'newGame' | OpenedGame>('menu')
  const saves = useSaves(player, openSaves), [shut, setShut] = useState<ReadonlyMap<Uuid, WhyShut>>(new Map()), playing = typeof place === 'object'
  const lookAgain = useEffectEvent(() => saves?.look())

  function toMenu(): void {
    saves?.look()
    setPlace('menu')
  }
  const cannotOpen = (save: Uuid, why: WhyShut): void => setShut((others) => new Map(others).set(save, why))

  // Si chiede se dentro c'è ancora lui appena si apre la pagina, e ogni volta che ci si torna da un'altra scheda: intanto l'accesso può essere
  // finito, o può essere entrato un altro. E l'accesso si allunga (PA-09): la pagina, mentre si prepara sul sito, non può farlo.
  useEffect(() => {
    if (!player || playing) return
    rememberBeingHere()
    const check = () => {
      whoIsIn(player)(AbortSignal.timeout(PATIENCE)).then((who) => {
        if (who === 'another') location.reload()
        if (who === 'nobody') {
          setPlayer(null)
          setPlace('menu')
        }
      }).catch(report)
    }
    const backHere = () => {
      if (document.hidden) return
      check()
      lookAgain()
    }
    if (!document.hidden) check()
    document.addEventListener('visibilitychange', backHere)
    return () => document.removeEventListener('visibilitychange', backHere)
  }, [player, playing])

  if (saves && playing) return <Playing opened={place} saves={saves} onLeave={toMenu} onShut={cannotOpen} {...standIns} />
  return (
    <>
      {saves && place === 'newGame'
        ? <NewGamePage saves={saves} onReady={setPlace} onLeave={toMenu} createStudio={standIns.createStudio} />
        : (
          <Frame>
            <InBrowser>
              {arrived === 'unreachable'
                ? <Unreachable />
                : player
                  ? <Menu player={player} saves={saves} shut={shut} onReady={setPlace} onShut={cannotOpen} onNewGame={() => setPlace('newGame')} onLeave={() => setPlayer(null)} />
                  : <Account onEnter={setPlayer} />}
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
