'use client'

import { useEffect, useState } from 'react'
import type { SlotsView } from '@/save/client'
import { parts, saves as texts } from '@/text'
import type { Saves } from '../game-page/saves'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { Problem } from '../parts/problem'
import { report } from '../report'
import { PATIENCE } from '../site'

interface SendingProps extends Pick<Saves, 'client' | 'state'> {
  readonly view: SlotsView
  /** «Vai al menu»: le copie restano in questo browser, e partono appena il sito risponde. */
  readonly onMenu: () => void
}

/** Prima del menu, le copie che il sito non ha ancora: partono da sole, una alla volta, dalla più vecchia (SC-19, PA-120). */
export function Sending({ client, state, view: { waiting, asking }, onMenu }: SendingProps) {
  const { late: { words, buttons }, page } = useTexts(texts), { retry } = useTexts(parts).buttons
  // quelle che aspettano una scelta non partono: intanto vanno le altre
  const place = waiting.findIndex(({ save }) => !asking.some(({ copy }) => copy.save === save)), next = place < 0 ? null : waiting[place]
  const [first] = useState(waiting.length), all = Math.max(first, waiting.length), [tries, setTries] = useState(0), [stuck, setStuck] = useState<string | null>(null)
  /** Ogni copia, e ogni volta che si riprova, ha i suoi dieci secondi (SC-12). */
  const now = next && `${next.save} ${tries}`

  useEffect(() => {
    if (!now) return
    const stop = new AbortController(), giveUp = (): void => { if (!stop.signal.aborted) setStuck(now) }, timer = setTimeout(giveUp, PATIENCE)
    client.send(stop.signal).then((sent) => { if (!sent) giveUp() }, (error: unknown) => { if (!stop.signal.aborted) report(error) })
    return () => {
      stop.abort()
      clearTimeout(timer)
    }
  }, [client, now])

  if (!next) return null
  return (
    // di solito dura un attimo, e allora non si scrive niente
    <div className="flex flex-col gap-4 transition-opacity delay-300 duration-200 starting:opacity-0">
      <div role="status">
        <p className="text-lg text-balance">{words.missing(next.summary)}{stuck !== now && ` ${words.sending}`}</p>
        {all > 1 && <p className="text-muted-foreground">{words.which({ n: all - waiting.length + place + 1, all })}</p>}
      </div>
      {stuck === now && (
        <>
          <Problem>{state.elsewhere ? words.elsewhere : page.words.stays}</Problem>
          <div className="flex gap-3">
            <Button tone="main" size="large" onClick={() => setTries(tries + 1)}>{retry}</Button>
            <Button tone="quiet" size="large" onClick={onMenu}>{buttons.toMenu}</Button>
          </div>
        </>
      )}
    </div>
  )
}
