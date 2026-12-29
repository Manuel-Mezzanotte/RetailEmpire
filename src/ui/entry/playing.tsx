'use client'

import { cn } from 'cn'
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react'
import type { Uuid } from '@/shared/saves'
import { entry, parts, saves as texts } from '@/text'
import { GameScreen } from '../game/game-screen'
import type { GameStatus, OpenShop } from '../game/open-shop'
import { useFailing } from '../game-page/failing'
import { GamePage } from '../game-page/game-page'
import { keepSaving, type Keeper } from '../game-page/keeper'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { OpeningProblem } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { Frame } from './frame'

/** Nelle pagine di sviluppo, la mappa piatta e le miniature finte al posto del negozio 3D. */
export type StandIns = Pick<ComponentProps<typeof GameScreen>, 'createWorld' | 'createStudio'>

interface PlayingProps extends StandIns {
  readonly opened: OpenedGame
  readonly saves: Saves
  /** Le copie che il gioco non è riuscito ad aprire, e perché. */
  readonly shut: ReadonlyMap<Uuid, WhyShut>
  readonly onShut: (save: Uuid, why: WhyShut) => void
  /** Si torna al menu. */
  readonly onLeave: () => void
  /** La partita da aprire non si apre. `again`: non era quella con cui si era entrati, ma un'altra caricata dopo. */
  readonly onBack: (again: boolean) => void
}

/** Una partita: prima il caricamento, poi il negozio. */
export function Playing({ opened, ...rest }: PlayingProps) {
  const [now, setNow] = useState({ opened, attempt: 0 })
  return <Attempt key={now.attempt} {...rest} opened={now.opened} again={now.attempt > 0} onAgain={(opened) => setNow({ opened, attempt: now.attempt + 1 })} />
}

type Loading = Extract<GameStatus, { is: 'loading' }>

function Attempt({ opened, saves, shut, onShut, onLeave, onBack, again, onAgain, ...standIns }: PlayingProps & { readonly again: boolean; readonly onAgain: (opened: OpenedGame) => void }) {
  const { client } = saves, { play, from, first } = opened, { words, buttons } = useTexts(entry).loading, { retry } = useTexts(parts).buttons, { load } = useTexts(texts)
  const [loading, setLoading] = useState<Loading>({ is: 'loading', doing: 'download', done: 0 }), [shop, setShop] = useState<OpenShop | null>(null), [stopped, setStopped] = useState(false)
  const keeper = useRef<Keeper>(null), lastCopy = useOpening(saves, begin, goBack), notices = useFailing(shop, saves.state.failing), open = shop !== null

  // una partita che si è fermata non si salva più (docs/TECNICA.md, 8)
  useEffect(() => {
    if (!shop || stopped) return
    const mine = keeper.current = keepSaving(client, { play, shop, first })
    return () => mine.end()
  }, [client, play, shop, first, stopped])

  // SC-153: se c'è qualcosa che il sito non ha ancora, è il browser a chiedere se si vuole davvero uscire
  const unsaved = useEffectEvent((): boolean => keeper.current?.closing() || saves.state.word !== 'saved')
  useEffect(() => {
    if (!open || stopped) return
    const ask = (event: BeforeUnloadEvent): void => { if (unsaved()) event.preventDefault() }
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [open, stopped])

  function hear(status: GameStatus): void {
    switch (status.is) {
      case 'loading': return setLoading(status)
      case 'open': return setShop(status.shop)
      case 'cannotOpen': return from ? goBack(from, status.why === 'newer' ? 'newer' : 'convert') : leave()
      case 'stopped': setStopped(true)
    }
  }
  function leave(): void {
    client.leave(play)
    onLeave()
  }
  /** Una copia non si apre: si torna dove si legge perché. */
  function goBack(save: Uuid, why: WhyShut): void {
    client.leave(play)
    onShut(save, why)
    onBack(again)
  }
  function begin(next: OpenedGame): void {
    client.leave(play)
    onAgain(next)
  }
  /** Si riparte dalla sua ultima copia. Se non ne ha ancora fatta una è cambiato poco o niente, e si riparte da com'era. */
  const retryIt = (): void => (keeper.current?.kept ? lastCopy.load(1) : onAgain(opened))

  return (
    <>
      <GameScreen
        game={opened.game} onStatus={hear} notices={notices} {...standIns}
        gamePage={<GamePage saves={saves} keeper={keeper} shut={shut} onShut={onShut} onReady={begin} onLeave={leave} />}
      />
      {/* sta sopra il negozio finché non è pronto, poi svanisce; finito di svanire, per il browser non c'è più */}
      <div className={cn('fixed inset-0 transition-[opacity,display] transition-discrete duration-300', open && 'pointer-events-none hidden opacity-0')}>
        <Frame>
          {stopped
            ? (
              <div className="flex flex-col items-start gap-4">
                <Problem>{loading.doing === 'download' ? words.noDownload : words.noPrepare}</Problem>
                <div className="flex gap-3">
                  <Button tone="main" onClick={retryIt}>{retry}</Button>
                  <Button tone="quiet" onClick={leave}>{buttons.toMenu}</Button>
                </div>
              </div>
            )
            : <Progress {...loading} over={open} />}
        </Frame>
      </div>
      {open && stopped && (
        <FullScreenNotice title={words.stopped} main={{ text: retry, doing: lastCopy.waiting ? load.buttons.opening : null, onClick: retryIt }} other={{ text: buttons.toMenu, onClick: leave }}>
          {lastCopy.problem && <OpeningProblem problem={lastCopy.problem} />}
        </FullScreenNotice>
      )}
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
