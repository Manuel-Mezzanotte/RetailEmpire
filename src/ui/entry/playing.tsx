'use client'

import { cn } from 'cn'
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react'
import type { Asking, Choice, Opening } from '@/save/client'
import type { Player } from '@/shared/account'
import type { Uuid } from '@/shared/saves'
import { entry, parts, saves as texts } from '@/text'
import { GameScreen } from '../game/game-screen'
import type { GameStatus, OpenShop } from '../game/open-shop'
import { Cloud } from '../game-page/cloud'
import { MovedAway, PlayingElsewhere } from '../game-page/another-window'
import { GamePage } from '../game-page/game-page'
import { keepSaving, type Keeper } from '../game-page/keeper'
import { useOpening, type OpenedGame, type WhyShut } from '../game-page/opening'
import { OpeningProblem } from '../game-page/questions'
import { useOwnNotices } from '../game-page/own-notices'
import type { Saves } from '../game-page/saves'
import { TwoCopies, useChoosing } from '../game-page/two-copies'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { FullScreenNotice } from '../parts/full-screen-notice'
import { Problem } from '../parts/problem'
import { report } from '../report'
import { useSite } from '../site'
import { AccountPage } from './account-page'
import { Frame } from './frame'
import { SignInAgain } from './sign-in-again'

/** Nelle pagine di sviluppo, la mappa piatta e le miniature finte al posto del negozio 3D. */
export type StandIns = Pick<ComponentProps<typeof GameScreen>, 'createWorld' | 'createStudio'>

interface PlayingProps extends StandIns {
  readonly opened: OpenedGame
  readonly saves: Saves
  readonly player: Player
  /** Le copie che il gioco non è riuscito ad aprire, e perché. */
  readonly shut: ReadonlyMap<Uuid, WhyShut>
  readonly onShut: (save: Uuid, why: WhyShut) => void
  /** Si torna al menu. */
  readonly onLeave: () => void
  /** L'accesso è finito, e non si rientra: si torna alla pagina dell'accesso (PA-125). */
  readonly onOut: () => void
  /** La partita da aprire non si apre. `again`: non era quella con cui si era entrati, ma un'altra caricata dopo. */
  readonly onBack: (again: boolean) => void
}

/** Una partita: prima il caricamento, poi il negozio. */
export function Playing({ opened, ...rest }: PlayingProps) {
  const [now, setNow] = useState({ opened, attempt: 0 })
  return <Attempt key={now.attempt} {...rest} opened={now.opened} again={now.attempt > 0} onAgain={(opened) => setNow({ opened, attempt: now.attempt + 1 })} />
}

type Loading = Extract<GameStatus, { is: 'loading' }>

function Attempt({ opened, saves, player, shut, onShut, onLeave, onOut, onBack, again, onAgain, ...standIns }: PlayingProps & { readonly again: boolean; readonly onAgain: (opened: OpenedGame) => void }) {
  const { client } = saves, { play, from, first } = opened, { words, buttons } = useTexts(entry).loading, { retry } = useTexts(parts).buttons, { load, apart } = useTexts(texts)
  const [loading, setLoading] = useState<Loading>({ is: 'loading', doing: 'download', done: 0 }), [shop, setShop] = useState<OpenShop | null>(null), [stopped, setStopped] = useState(false)
  const keeper = useRef<Keeper>(null), lastCopy = useOpening(saves, begin, goBack), notices = useOwnNotices(shop, saves.state), open = shop !== null

  // una partita che si è fermata non si salva più (docs/TECNICA.md, 8)
  useEffect(() => {
    if (!shop || stopped) return
    const mine = keeper.current = keepSaving(client, { play, shop, first })
    return () => mine.end()
  }, [client, play, shop, first, stopped])

  // Sul sito c'è altro, e sceglie il giocatore (PA-108). La partita si ferma, e la copia di cui si parla è la partita com'è adesso: se dopo
  // è cambiato qualcosa ne nasce un'altra, che farà la stessa domanda
  const asking = saves.view?.asking[0], asked = asking?.copy.save, [ready, setReady] = useState<Uuid | 'moved' | 'out' | null>(null), [theirs, setTheirs] = useState<Uuid | null>(null), site = useSite()
  const choosing = useChoosing(saves, chosen)
  // Anche quando la partita passa a un'altra finestra (PA-107), o finisce l'accesso (PA-122), qui si ferma, e la copia di cui si parla è la partita com'è adesso
  const moved = saves.state.elsewhere && !stopped, out = saves.state.access !== 'in', why = asked ?? (moved ? 'moved' : out ? 'out' : null)
  useEffect(() => {
    if (!shop || !why) return
    shop.controls.pause(true)
    // la domanda si fa comunque: anche se quest'ultima copia non riesce, o se non è cambiato niente
    const now = async (): Promise<void> => { if (keeper.current?.behind) await keeper.current.keep() }
    now().catch(report).finally(() => setReady(why))
  }, [shop, why])
  useEffect(() => (moved && ready === 'moved' ? keeper.current?.rest() : undefined), [moved, ready])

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
  /** Prima di uscire dall'account la partita si ferma, e se è cambiato qualcosa se ne fa una copia. */
  async function settle(): Promise<void> {
    shop?.controls.pause(true)
    if (keeper.current?.behind) await keeper.current.keep()
  }
  /** «Ricarica» (SC-128): prima una copia, e la si manda. Se il sito non la prende resta nel browser, che intanto chiede se si vuole uscire davvero (SC-153). */
  async function reload(): Promise<void> {
    await settle()
    await client.send()
    location.reload()
  }
  function signedOut(): void {
    client.leave(play)
    onOut()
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
  /** Scelto che cosa fare della partita aperta: si riapre quella del sito, o si torna al menu se lì non c'è più niente (PA-108, PA-121). */
  function chosen({ slot, there }: Asking, choice: Choice): void {
    if (slot !== 1 || choice === 'back') return
    // da qui in poi di questa non nascono più copie: ne farebbero un'altra uguale a quella appena messa via
    client.leave(play)
    if (there) reopen(there.save)
    else onLeave()
  }
  function reopen(save: Uuid): void {
    setTheirs(save)
    site.ask((stop) => client.open(1, save, null, stop), (opening: Opening) => {
      if (opening.is === 'ready' && opening.saved) onAgain({ play: opening.play, game: { saved: opening.saved }, from: save, first: false })
      else if (opening.is === 'broken') goBack(save, 'convert')
      // intanto lì c'è un'altra copia ancora: si sceglie dal menu
      else onLeave()
    })
  }
  /** Si riparte dalla sua ultima copia. Se non ne ha ancora fatta una è cambiato poco o niente, e si riparte da com'era. */
  const retryIt = (): void => (keeper.current?.kept ? lastCopy.load(1) : onAgain(opened))

  return (
    <>
      <GameScreen
        game={opened.game} onStatus={hear} notices={notices} onReload={() => { reload().catch(report) }} cloud={<Cloud {...saves.state} />} {...standIns}
        gamePage={<GamePage saves={saves} keeper={keeper} shut={shut} onShut={onShut} onReady={begin} onLeave={leave} />}
        accountPage={<AccountPage saves={saves} player={player} settle={settle} onOut={signedOut} />}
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
      {asking && ready === asked && <TwoCopies key={asked} asking={asking} choosing={choosing} />}
      {moved && !asking && ready === why && <MovedAway saves={saves} play={play} keeper={keeper} onReady={begin} onShut={goBack} onLeave={leave} />}
      {/* sta sopra le altre domande: finché non si rientra il sito non risponde a nessuna. Chi rientra trova la partita in pausa, com'era */}
      {out && open && ready !== null && <SignInAgain player={player} another={saves.state.access === 'another'} failing={saves.state.failing} onEntered={() => client.wake()} onLeave={signedOut} />}
      {stopped && <PlayingElsewhere {...lastCopy} doing={load.buttons.opening} />}
      {theirs && (
        <FullScreenNotice title={apart.words.reopening} main={{ text: retry, doing: site.waiting ? load.buttons.opening : null, onClick: () => reopen(theirs) }} other={{ text: buttons.toMenu, onClick: onLeave }}>
          {site.silent && <OpeningProblem problem="silent" />}
        </FullScreenNotice>
      )}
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
