'use client'

import { useEffect, useState } from 'react'
import type { Player } from '@/shared/account'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { SmallWindowNotice } from '../parts/full-screen-notice'
import { InBrowser } from '../parts/in-browser'
import { Problem } from '../parts/problem'
import { report } from '../report'
import { PATIENCE } from '../site'
import { hasBeenHere, rememberBeingHere } from './been-here'
import { Frame } from './frame'
import { Menu } from './menu'
import { whoIsIn } from './requests'
import { SignIn } from './sign-in'
import { SignUp } from './sign-up'

interface EntryScreenProps {
  /** Chi è già collegato quando si apre la pagina; `unreachable` se il sito non è riuscito a saperlo. */
  readonly player: Player | null | 'unreachable'
}

/** Tutto ciò che viene prima di giocare, in un indirizzo solo: chi non è dentro si registra o entra, chi è dentro trova il menu. */
export function EntryScreen({ player }: EntryScreenProps) {
  return (
    <Frame>
      <InBrowser>
        {player === 'unreachable' ? <Unreachable /> : <Entry arrived={player} />}
        <SmallWindowNotice />
      </InBrowser>
    </Frame>
  )
}

function Entry({ arrived }: { readonly arrived: Player | null }) {
  const [player, setPlayer] = useState(arrived), [email, setEmail] = useState('')
  // chi non è mai entrato da qui vede prima la registrazione, gli altri l'accesso (SC-18)
  const [isNew, setNew] = useState(() => !arrived && !hasBeenHere())

  // Si chiede se dentro c'è ancora lui appena si apre la pagina, e ogni volta che ci si torna da un'altra scheda: intanto l'accesso può essere
  // finito, o può essere entrato un altro. E l'accesso si allunga (PA-09): la pagina, mentre si prepara sul sito, non può farlo.
  useEffect(() => {
    if (!player) return
    const check = () => {
      if (document.hidden) return
      whoIsIn(player)(AbortSignal.timeout(PATIENCE)).then((who) => {
        if (who === 'nobody') setPlayer(null)
        if (who === 'another') location.reload()
      }).catch(report)
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [player])

  function enter(player: Player): void {
    rememberBeingHere()
    setNew(false)
    setEmail('')
    setPlayer(player)
  }

  if (player) return <Menu player={player} onLeave={() => setPlayer(null)} />
  if (isNew) return <SignUp onEnter={enter} onHaveAccount={(email) => { setEmail(email); setNew(false) }} />
  return <SignIn startsWith={email} onEnter={enter} onCreateAccount={() => setNew(true)} />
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
