'use client'

import { useEffect, useState } from 'react'
import type { Player } from '@/shared/account'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { SmallWindowNotice } from '../parts/full-screen-notice'
import { InBrowser } from '../parts/in-browser'
import { report } from '../report'
import { SiteTrouble } from './account-form'
import { hasBeenHere, rememberBeingHere } from './been-here'
import { Frame } from './frame'
import { Menu } from './menu'
import { SignIn } from './sign-in'
import { SignUp } from './sign-up'
import { askWhoIsIn } from './site'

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
  const [player, setPlayer] = useState(arrived)
  // chi non è mai entrato da qui vede prima la registrazione (SC-18)
  const [place, setPlace] = useState<'signUp' | 'signIn'>(() => (hasBeenHere() ? 'signIn' : 'signUp')), [email, setEmail] = useState('')

  // la pagina che si prepara sul sito non può allungare l'accesso (PA-09): lo fa questa richiesta, appena si apre
  useEffect(() => {
    if (!arrived) return
    askWhoIsIn(arrived).then((reply) => {
      if (!('trouble' in reply)) return
      if (reply.trouble.no?.code === 'AUTH_REQUIRED') setPlayer(null)
      else if (reply.trouble.no?.code === 'ACCOUNT_CHANGED') location.reload()
    }).catch(report)
  }, [arrived])

  function enter(player: Player): void {
    rememberBeingHere()
    setPlayer(player)
  }

  if (player) return <Menu player={player} onLeave={() => { setEmail(''); setPlace('signIn'); setPlayer(null) }} />
  if (place === 'signIn') return <SignIn startsWith={email} onEnter={enter} onCreateAccount={() => setPlace('signUp')} />
  return <SignUp onEnter={enter} onHaveAccount={(email) => { setEmail(email); setPlace('signIn') }} />
}

/** Il sito c'è, ma il suo database non risponde: non si sa nemmeno se si è collegati. */
function Unreachable() {
  const { buttons } = useTexts(entry).account
  return (
    <div className="flex flex-col items-start gap-3">
      <SiteTrouble trouble={{ no: null, seconds: 0 }} />
      <Button onClick={() => location.reload()}>{buttons.retry}</Button>
    </div>
  )
}
