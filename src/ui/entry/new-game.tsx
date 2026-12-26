'use client'

import { cn } from 'cn'
import { Check, ChevronLeft, Minus } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import type { Room } from '@/save/client'
import { shopNameProblem, shownOnSign, tidyShopName } from '@/shared/shop-name'
import symbols from '@/shared/symbols/shop.json'
import { COMPANY_TINTS, type CompanyTint, DARK_INK, TINTS } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { entry, parts, saves as texts } from '@/text'
import { lostBy, stillHolds } from '../game-page/copies'
import type { OpenedGame } from '../game-page/opening'
import { BeforeNewGame } from '../game-page/room-questions'
import type { Saves } from '../game-page/saves'
import { useTexts } from '../language'
import { BareButton, Button } from '../parts/button'
import { Icon } from '../parts/icon'
import { Problem } from '../parts/problem'
import { ShopSymbol } from '../parts/shop-symbol'
import { TextField } from '../parts/text-field'
import { useSite } from '../site'
import { BACKGROUND } from './backdrop'
import { Frame } from './frame'
import { PickOne } from './pick-one'
import { SignPreview } from './sign-preview'

const SYMBOLS = Object.keys(symbols) as (keyof typeof symbols)[]
/** In un messaggio si leggono al massimo tanti caratteri che sull'insegna non ci sono. */
const MOST = 5
/** SC-170: di quanto crescono le misure, da 1 nella finestra più piccola a 1,6 in quella da 1920 × 1080. Si scrive `calc(52 * var(--grow))`. */
const GROW = '[--grow:clamp(1px,min(1px+(100vw-1152px)/1280,1px+(100vh-620px)/766),1.6px)]'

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
  const [typed, setTyped] = useState(''), [symbol, setSymbol] = useState(SYMBOLS.indexOf('apple')), [avatar, setAvatar] = useState<0 | 1>(1)
  const [main, setMain] = useState<CompanyTint>(24), [second, setSecond] = useState<CompanyTint>(25)

  // PA-19: il nome si guarda mentre lo si scrive. Chi non ha ancora finito non ha sbagliato niente: il motivo si legge lo stesso, ma in grigio
  const shop = tidyShopName(typed), wrong = shopNameProblem(shop), unfinished = wrong === 'empty' || wrong === 'short'
  const reason = wrong && (typeof wrong === 'object' ? refusals.notOnSign({ signs: wrong.strange.slice(0, MOST).join(' ') }) : refusals.nameMalformed)

  const there = lostBy(view, null)
  if (there && !(room && stillHolds(view, room))) return <Frame><BeforeNewGame view={view} there={there} onAnswer={setRoom} onCancel={onLeave} /></Frame>

  function create(): void {
    const [seed] = crypto.getRandomValues(new Uint32Array(1)), game = crypto.randomUUID()
    // PA-24: la difficoltà si sceglie dalla fase 2
    const start = { shop, symbol, main, second, avatar, difficulty: 'normal', seed, game } as const
    setRefused(false)
    site.ask((stop) => client.begin(game, there && room, stop), (opening) => {
      if (opening.is === 'ready') onReady({ play: opening.play, game: { start }, from: null, first: true })
      // PA-118: non è cambiato niente
      else setRefused(opening.is === 'notKept')
    })
  }

  return (
    <main className="h-full overflow-hidden" style={{ background: BACKGROUND }}>
      {/* Invio preme «Crea partita» (SC-165) */}
      <form noValidate onSubmit={(event) => { event.preventDefault(); create() }} className={cn('mx-auto flex h-full max-h-[1080px] max-w-[1920px] flex-col gap-4 px-[clamp(32px,32px+(100vw-1280px)*.1,96px)] pt-4 pb-6', GROW)}>
        <Button tone="quiet" icon={ChevronLeft} onClick={onLeave} className="self-start">{buttons.toMenu}</Button>
        <div className="my-auto flex min-h-0 gap-[clamp(36px,36px+(100vw-1280px)*.044,64px)]">
          <section className="flex w-[min(430px+(100vw-1152px)*50/128,480px+(100vw-1280px)*80/640,560px)] shrink-0 flex-col gap-[calc(16*var(--grow))]">
            <h1 className="text-[calc(30*var(--grow))] leading-tight font-semibold">{words.title}</h1>
            <div className="-mx-2 flex min-h-0 flex-1 flex-col justify-between gap-[calc(16*var(--grow))] overflow-y-auto px-2 pb-1">
              <TextField label={words.name} value={typed} onChange={setTyped} maxLength={60} autoFocus autoComplete="off" problem={unfinished ? null : reason} hint={reason} />
              <Row label={words.symbol} above>
                <PickOne
                  label={words.symbol} chosen={symbol} onPick={setSymbol} className="grid grid-cols-6 gap-2 [&_svg]:size-[calc(28*var(--grow))]"
                  options={SYMBOLS.map((name, value) => ({ value, name: words.symbols[name] }))}
                  look="h-[calc(52*var(--grow))] border border-input bg-card hover:bg-accent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground"
                >
                  {({ value }) => <ShopSymbol symbol={value} />}
                </PickOne>
              </Row>
              <div className="flex flex-col gap-[calc(16*var(--grow))]">
                <Colors label={words.main} chosen={main} taken={second} onPick={setMain} />
                <Colors label={words.second} chosen={second} taken={main} onPick={setSecond} />
              </div>
              <Row label={words.avatar}>
                <PickOne
                  label={words.avatar} chosen={avatar} onPick={setAvatar} className="flex gap-2"
                  options={[{ value: 0, name: words.female }, { value: 1, name: words.male }]}
                  look="min-h-9 border border-input bg-card px-4 font-semibold hover:bg-accent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground"
                >
                  {({ name }) => name}
                </PickOne>
              </Row>
            </div>
          </section>
          <div className="min-w-0 flex-1"><SignPreview front={shownOnSign(shop)} symbol={symbol} main={main} second={second} avatar={avatar} createStudio={createStudio} /></div>
        </div>
        <footer className="flex items-center justify-end gap-4">
          {site.silent || refused ? <Problem>{room?.keepIn ? notKept : noAnswer}</Problem> : <p className="text-sm text-muted-foreground">{words.forGood}</p>}
          {/* il motivo si legge accanto al nome (PA-19): qui lo sente chi usa un lettore di schermo */}
          <span id={why} className="sr-only">{reason}</span>
          <BareButton submit tone="final" size="large" off={!!wrong} reason={wrong ? why : undefined} doing={site.waiting ? buttons.creating : null}>{buttons.create}</BareButton>
        </footer>
      </form>
    </main>
  )
}

function Row({ label, above = false, children }: { readonly label: string; readonly above?: boolean; readonly children: ReactNode }) {
  return (
    <div className={cn('flex', above ? 'flex-col gap-1' : 'items-center')}>
      <span aria-hidden className={cn('text-sm font-semibold', !above && 'w-24 shrink-0')}>{label}</span>
      {children}
    </div>
  )
}

interface ColorsProps {
  readonly label: string
  readonly chosen: CompanyTint
  /** Quello dell'altra riga: qui è spento (PA-21, SC-190). */
  readonly taken: CompanyTint
  readonly onPick: (tint: CompanyTint) => void
}

/** Una riga di sei colori, con accanto il nome di quello scelto. */
function Colors({ label, chosen, taken, onPick }: ColorsProps) {
  const { words } = useTexts(entry).newGame
  return (
    <Row label={label}>
      <PickOne
        label={label} chosen={chosen} onPick={onPick} className="flex gap-2" look="size-[calc(20px+16*var(--grow))]"
        options={COMPANY_TINTS.map((tint) => ({ value: tint, off: tint === taken, name: tint === taken ? words.taken({ color: words.colors[tint] }) : words.colors[tint] }))}
      >
        {({ value, off }) => (
          <span className={cn('grid size-full place-items-center rounded-lg', off && 'opacity-30')} style={{ background: TINTS[value].color, color: TINTS[value].ink === 'white' ? '#fff' : DARK_INK }}>
            {value === chosen && <Icon of={Check} size={22} />}
            {off && <Icon of={Minus} size={22} />}
          </span>
        )}
      </PickOne>
      <span className="ml-3">{words.colors[chosen]}</span>
    </Row>
  )
}
