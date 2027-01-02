'use client'

import { useId, useState } from 'react'
import type { Room } from '@/save/client'
import type { NewGame } from '@/shared/envelopes'
import { shopNameProblem, shownOnSign, tidyShopName } from '@/shared/shop-name'
import symbols from '@/shared/symbols/shop.json'
import type { CompanyTint } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { entry, parts, saves as texts } from '@/text'
import { lostBy, stillHolds } from '../game-page/copies'
import { PlayingElsewhere } from '../game-page/another-window'
import type { OpenedGame, OpeningCopy } from '../game-page/opening'
import { BeforeNewGame } from '../game-page/questions'
import type { Saves } from '../game-page/saves'
import { useTexts } from '../language'
import { BareButton } from '../parts/button'
import { Picture } from '../parts/picture'
import { Problem } from '../parts/problem'
import { ShopSymbol } from '../parts/shop-symbol'
import { TextField } from '../parts/text-field'
import { useSite } from '../site'
import { CompanyColors } from './company-colors'
import { PickDifficulty } from './difficulty'
import { Frame } from './frame'
import { PickOne } from './pick-one'
import { SignPreview } from './sign-preview'
import { WidePage } from './wide-page'

const SYMBOLS = Object.keys(symbols) as (keyof typeof symbols)[]
/** In un messaggio si leggono al massimo tanti caratteri che sull'insegna non ci sono. */
const MOST = 5

interface NewGameProps {
  readonly saves: Saves
  readonly onReady: (opened: OpenedGame) => void
  readonly onLeave: () => void
  readonly createStudio?: () => Studio
}

/**
 * «Nuova partita» (SC-22): a sinistra le scelte, a destra l'insegna. È già tutto scelto, tranne il nome. Se nello slot 1 c'è una partita, prima
 * si chiede che cosa farne (SC-23): succede tutto con «Crea partita». Se intanto gli slot cambiano la domanda si rifà, e ciò che si è scelto resta.
 */
export function NewGamePage({ saves: { client, view }, onReady, onLeave, createStudio }: NewGameProps) {
  const { words, buttons, refusals } = useTexts(entry).newGame, { noAnswer } = useTexts(parts).words, { notKept } = useTexts(texts).room.refusals, why = useId()
  const site = useSite(), [room, setRoom] = useState<Room | null>(null), [refused, setRefused] = useState(false)
  // PA-106: «Continua qui» vale finché la partita non è cominciata
  const [elsewhere, setElsewhere] = useState<OpeningCopy['elsewhere']>(null), [taken, setTaken] = useState(false)
  const [typed, setTyped] = useState(''), [symbol, setSymbol] = useState(SYMBOLS.indexOf('apple')), [avatar, setAvatar] = useState<0 | 1>(1)
  const [main, setMain] = useState<CompanyTint>(24), [second, setSecond] = useState<CompanyTint>(25)
  // PA-25
  const [difficulty, setDifficulty] = useState<NewGame['difficulty']>('normal')

  // PA-19: il nome si guarda mentre lo si scrive. Chi non ha ancora finito non ha sbagliato niente: il motivo si legge lo stesso, ma in grigio
  const shop = tidyShopName(typed), wrong = shopNameProblem(shop), unfinished = wrong === 'empty' || wrong === 'short'
  const reason = wrong && (typeof wrong === 'object' ? refusals.notOnSign({ signs: wrong.strange.slice(0, MOST).join(' ') }) : refusals.nameMalformed)

  const there = lostBy(view, null)
  if (there && !(room && stillHolds(view, room))) return <Frame><BeforeNewGame view={view} there={there} onAnswer={setRoom} onCancel={onLeave} /></Frame>

  function create(take = taken): void {
    setTaken(take)
    const [seed] = crypto.getRandomValues(new Uint32Array(1)), game = crypto.randomUUID()
    const start = { shop, symbol, main, second, avatar, difficulty, seed, game }
    setRefused(false)
    site.ask((stop) => client.begin(game, there && room, stop, take), (opening) => {
      setElsewhere(opening.is === 'elsewhere' ? { savedAt: opening.savedAt } : null)
      if (opening.is === 'ready') onReady({ play: opening.play, game: { start }, from: null, first: true })
      // PA-118: non è cambiato niente
      else setRefused(opening.is === 'notKept')
    })
  }

  return (
    <WidePage title={words.title} onLeave={onLeave}>
      {/* Invio preme «Crea partita» (SC-165) */}
      {/* `--grow`: fra 640 e 860 punti di altezza le tessere crescono con la finestra, così la colonna ci sta sempre */}
      <form noValidate onSubmit={(event) => { event.preventDefault(); create() }} className="grid min-h-0 [--grow:clamp(0px,100vh-640px,220px)] grid-cols-[468px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-5 low:gap-3.5 narrow:grid-cols-[432px_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col justify-between gap-3.25 *:shrink-0 short:gap-2 low:gap-1.5">
          <TextField within label={words.name} value={typed} onChange={setTyped} maxLength={60} autoFocus autoComplete="off" problem={unfinished ? null : reason} hint={reason} />
          <PickOne
            label={words.symbol} chosen={symbol} onPick={setSymbol} className="tile grid grid-cols-6 gap-x-2.25 gap-y-2.75 px-3 pt-2.75 pb-3.75 short:gap-2 short:px-2.25 short:pt-1.75 short:pb-2.75"
            options={SYMBOLS.map((name, value) => ({ value, name: words.symbols[name] }))} look="press h-[calc(37px+var(--grow)*.086)] rounded-[14px] low:[--thick:5px]"
          >
            {({ value }) => <ShopSymbol symbol={value} size={27} />}
          </PickOne>
          <CompanyColors label={words.main} chosen={main} taken={second} onPick={setMain} />
          <CompanyColors label={words.second} chosen={second} taken={main} onPick={setSecond} />
          <PickOne
            label={words.avatar} chosen={avatar} onPick={setAvatar} className="grid grid-cols-2 gap-3.25 pb-1.25 short:gap-2.5"
            options={[{ value: 0, name: words.female }, { value: 1, name: words.male }]}
            look="press group h-28 grid-cols-[96px_1fr] gap-3 p-1.75 text-[19px] short:h-[calc(70px+var(--grow)*.19)] short:grid-cols-[calc(66px+var(--grow)*.136)_1fr] low:text-[17px]"
          >
            {({ value, name }) => (
              <>
                <Picture tone={value === avatar ? 'chosen' : 'plain'} className="size-full">
                  {/* eslint-disable-next-line @next/next/no-img-element -- piccola, e già della misura giusta */}
                  <img src={`/photos/standing-${value}.webp`} alt="" className="absolute top-2 left-1/2 h-[240%] max-w-none -translate-x-1/2 short:top-1 low:h-[268%]" />
                </Picture>
                <span className="justify-self-start">{name}</span>
              </>
            )}
          </PickOne>
          <PickDifficulty chosen={difficulty} onPick={setDifficulty} />
        </div>
        <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-4 low:gap-3">
          <SignPreview front={shownOnSign(shop)} symbol={symbol} main={main} second={second} avatar={avatar} createStudio={createStudio} />
          <div className="flex items-center justify-between gap-5 pb-1.75 text-lg leading-tight low:gap-3 low:text-base low:leading-tight">
            {site.silent || refused ? <Problem>{room?.keepIn ? notKept : noAnswer}</Problem> : <p className="text-muted-foreground">{words.forGood}</p>}
            {/* il motivo si legge sotto il nome (PA-19): qui lo sente chi usa un lettore di schermo */}
            <span id={why} className="sr-only">{reason}</span>
            <BareButton submit tone="main" size="large" off={!!wrong} reason={wrong ? why : undefined} doing={site.waiting ? buttons.creating : null} className="min-h-15.5 shrink-0 px-8.5 text-[23px] low:min-h-13 low:px-6 low:text-xl">{buttons.create}</BareButton>
          </div>
        </div>
      </form>
      <PlayingElsewhere elsewhere={elsewhere} waiting={site.waiting} problem={site.silent ? 'silent' : null} doing={buttons.creating} take={() => create(true)} cancel={() => setElsewhere(null)} />
    </WidePage>
  )
}
