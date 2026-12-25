'use client'

import { cn } from 'cn'
import { useState, type ComponentProps } from 'react'
import type { NewGame } from '@/shared/envelopes'
import { entry, parts } from '@/text'
import { GameScreen } from '../game/game-screen'
import type { GameStatus } from '../game/open-shop'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { Frame } from './frame'

/** Nelle pagine di sviluppo, la mappa piatta e le miniature finte al posto del negozio 3D. */
export type StandIns = Pick<ComponentProps<typeof GameScreen>, 'createWorld' | 'createStudio'>

interface PlayingProps extends StandIns {
  readonly start: NewGame
  readonly onLeave: () => void
}

/** Una partita: prima il caricamento, poi il negozio. «Riprova» ricomincia da capo. */
export function Playing(props: PlayingProps) {
  const [attempt, setAttempt] = useState(0)
  return <Attempt key={attempt} {...props} onRetry={() => setAttempt(attempt + 1)} />
}

type Loading = Extract<GameStatus, { is: 'loading' }>

function Attempt({ start, onLeave, onRetry, ...standIns }: PlayingProps & { readonly onRetry: () => void }) {
  const { words, buttons } = useTexts(entry).loading, { retry } = useTexts(parts).buttons
  const [loading, setLoading] = useState<Loading>({ is: 'loading', doing: 'download', done: 0 }), [open, setOpen] = useState(false), [stopped, setStopped] = useState(false)

  function hear(status: GameStatus): void {
    if (status.is === 'loading') setLoading(status)
    else if (status.is === 'open') setOpen(true)
    else setStopped(true)
  }

  return (
    <>
      <GameScreen game={{ start }} onStatus={hear} {...standIns} />
      {/* sta sopra il negozio finché non è pronto, poi svanisce; finito di svanire, per il browser non c'è più */}
      <div className={cn('fixed inset-0 transition-[opacity,display] transition-discrete duration-300', open && 'pointer-events-none hidden opacity-0')}>
        <Frame>
          {stopped
            ? (
              <div className="flex flex-col items-start gap-4">
                <Problem>{loading.doing === 'download' ? words.noDownload : words.noPrepare}</Problem>
                <div className="flex gap-3">
                  <Button onClick={onRetry}>{retry}</Button>
                  <Button tone="quiet" onClick={onLeave}>{buttons.toMenu}</Button>
                </div>
              </div>
            )
            : <Progress {...loading} over={open} />}
        </Frame>
      </div>
      {open && stopped && <FullScreenNotice title={words.stopped} main={{ text: retry, onClick: onRetry }} other={{ text: buttons.toMenu, onClick: onLeave }} />}
    </>
  )
}

/** Una frase e una barra (SC-25). I modelli già scaricati arrivano in un attimo: ciò che dura meno di tre decimi di secondo non si scrive. */
function Progress({ doing, done, over }: Loading & { readonly over: boolean }) {
  const { words } = useTexts(entry).loading
  return (
    <div className={cn('flex flex-col gap-3 transition-opacity duration-200', over ? 'opacity-0' : 'delay-300 starting:opacity-0')}>
      <p role="status" className="text-lg">{words[doing]}</p>
      <div role="progressbar" aria-label={words[doing]} aria-valuemin={0} aria-valuemax={1_000} aria-valuenow={done} className="h-2 overflow-hidden rounded-full bg-card shadow-inner">
        {/* passando a «Preparo il negozio» la barra ricomincia, e non torna indietro sotto gli occhi */}
        <div key={doing} className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${done / 10}%` }} />
      </div>
    </div>
  )
}
