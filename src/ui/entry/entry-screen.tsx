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
import { prepareSounds, sounds } from '../sounds'
import { Account } from './account'
import { rememberBeingHere } from './been-here'
import { CannotPlay } from './cannot-play'
import { Frame } from './frame'
import { LoadGamePage } from './load-game'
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

/** Dove si è: nel menu, in una delle sue pagine, o in una partita; e allora anche da dove la si è aperta. */
type Place = 'menu' | 'newGame' | 'load' | { readonly opened: OpenedGame; readonly from: 'menu' | 'load' }

/** Il gioco, in un indirizzo solo: chi non è dentro si registra o entra, chi è dentro trova il menu, e da lì una partita. */
export function EntryScreen({ player: arrived, openSaves, ...standIns }: EntryScreenProps) {
  const [player, setPlayer] = useState(arrived === 'unreachable' ? null : arrived), [place, setPlace] = useState<Place>('menu')
  const saves = useSaves(player, openSaves), [shut, setShut] = useState<ReadonlyMap<Uuid, WhyShut>>(new Map()), playing = typeof place === 'object'
  const lookAgain = useEffectEvent(() => saves?.look())

  /** Tornando dove si leggono gli slot si guarda di nuovo che cosa c'è: intanto si può aver giocato. */
  function goBack(to: 'menu' | 'load'): void {
    saves?.look()
    setPlace(to)
  }
  const toMenu = (): void => goBack('menu'), play = (from: 'menu' | 'load') => (opened: OpenedGame): void => setPlace({ opened, from })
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

  useEffect(() => (playing ? undefined : prepareSounds(sounds)), [playing])

  // una copia che non si apre dice perché dove la si è scelta; se la si è caricata giocando, lo si legge nel suo slot
  if (saves && playing) return <Playing opened={place.opened} saves={saves} shut={shut} onShut={cannotOpen} onLeave={toMenu} onBack={(again) => goBack(again ? 'load' : place.from)} {...standIns} />
  return (
    <>
      {saves && place === 'newGame'
        ? <NewGamePage saves={saves} onReady={play('menu')} onLeave={toMenu} createStudio={standIns.createStudio} />
        : saves && place === 'load'
          ? <LoadGamePage saves={saves} shut={shut} onReady={play('load')} onShut={cannotOpen} onLeave={toMenu} />
          : (
            <Frame>
              <InBrowser>
                {arrived === 'unreachable'
                  ? <Unreachable />
                  : player
                    ? <Menu player={player} saves={saves} shut={shut} onReady={play('menu')} onShut={cannotOpen} onNewGame={() => setPlace('newGame')} onLoad={() => setPlace('load')} onLeave={() => setPlayer(null)} />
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
