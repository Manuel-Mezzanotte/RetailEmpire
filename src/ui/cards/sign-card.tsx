'use client'

import { cn } from 'cn'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SignPage } from '@/shared/pages/sign'
import type { Reason } from '@/shared/reasons'
import { shopNameProblem, tidyShopName } from '@/shared/shop-name'
import { COMPANY_TINTS, TINTS, type CompanyTint } from '@/shared/tints'
import { cards, entry, parts, sayReason } from '@/text'
import { useLastPage, useShop } from '../game/shop'
import { useWanted } from '../game/wanted'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { BareButton } from '../parts/button'
import { enterPresses } from '../parts/choice'
import { Picture } from '../parts/picture'
import { Swatch } from '../parts/swatch'
import { TextField } from '../parts/text-field'
import { Tile } from '../parts/tile'
import { report } from '../report'
import { Bottom, Frame } from './frame'
import { isWritten } from './why'

interface Pair { readonly main: CompanyTint; readonly second: CompanyTint }
const samePair = (one: Pair, other: Pair): boolean => one.main === other.main && one.second === other.second
/** Quante lettere stanno sull'insegna (PA-19). */
const MOST = 24

/** La scheda dell'insegna (SC-64): si cambiano il nome e i due colori, gratis e quando si vuole. Il simbolo resta quello (PA-26). */
export function SignCard() {
  const shop = useShop(), [typed, setTyped] = useState<string | null>(null)
  // a ogni lettera si chiede se va bene: la risposta di prima resta finché non arriva la nuova, se no la scheda sparirebbe
  const { page } = useLastPage<SignPage>(shop, { page: 'sign', ...(typed === null ? {} : { name: typed }) })
  return page ? <Company page={page} typed={typed ?? page.name} onType={setTyped} /> : null
}

interface CompanyProps {
  readonly page: SignPage
  /** Ciò che c'è nella casella, com'è scritto. */
  readonly typed: string
  readonly onType: (name: string) => void
}
export function Company({ page, typed, onType }: CompanyProps) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(cards).sign, { cancel } = useTexts(parts).buttons, why = page.can.name
  // subito, senza aspettare la pagina: chi scrive in fretta è già alla lettera dopo quando lei risponde di quella prima
  const isGood = shopNameProblem(tidyShopName(typed)) === null
  // le regole li vogliono fra i sei (PA-21), e la pagina dice i loro. `found`: com'era tutto aprendo la scheda
  const now: Pair = { main: page.main as CompanyTint, second: page.second as CompanyTint }, [found] = useState({ ...now, name: page.name })
  // ciò che si è appena scelto, finché la pagina non lo dice anche lei: due clic di fila cambiano tutti e due i colori
  const [shown, want] = useWanted(now, samePair)
  const paint = (next: Pair, from: HTMLElement | null): void => controls.give({ do: 'shop.colors', ...next }, middle(from), want(next))

  // l'ultimo nome mandato alle regole; e quello scritto, se va bene e non lo sanno ancora: ci va anche chiudendo la scheda (SC-64)
  const sent = useRef(page.name), waiting = useRef<string | null>(null), box = useRef<HTMLDivElement>(null)
  useEffect(() => { waiting.current = isGood && tidyShopName(typed) !== sent.current ? typed : null }, [typed, isGood])
  const save = (name: string | null, then?: () => void): void => {
    waiting.current = null
    if (name === null) return then?.()
    sent.current = tidyShopName(name)
    controls.give({ do: 'shop.name', name }, middle(box.current), (done) => { if (done) then?.() })
  }
  const saveLast = useRef(save)
  useEffect(() => { saveLast.current = save })
  useEffect(() => () => { if (waiting.current !== null) saveLast.current(waiting.current) }, [])

  const finish = (): void => save(waiting.current, () => controls.close())
  const undo = (): void => {
    waiting.current = null
    if (sent.current !== found.name) save(found.name)
    if (shown.main !== found.main || shown.second !== found.second) paint({ main: found.main, second: found.second }, null)
    controls.close()
  }
  useKeys('panel', (event) => enterPresses(event, !isGood ? undefined : { text: buttons.done, onClick: finish }))

  const row = (which: keyof Pair, other: keyof Pair) => (
    <Colors label={words[which]} chosen={shown[which]} taken={shown[other]} onPick={(tint, from) => paint({ ...shown, [which]: tint }, from)} />
  )
  return (
    <Frame
      of="sign" name={words.name}
      bottom={(
        <Bottom>
          <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-2.5 pt-0.5 pb-1.5">
            <BareButton size="large" off={false} onClick={undo} className="h-13.5 px-3">{cancel}</BareButton>
            {/* perché è spento si legge sotto la casella */}
            <BareButton tone="main" size="large" icon={Check} off={!isGood} onClick={finish} className="h-13.5 px-3">{buttons.done}</BareButton>
          </div>
        </Bottom>
      )}
    >
      <SignTile page={page} name={typed} isGood={isGood} colors={shown} />
      {/* la riga del perché si apre solo quando c'è: vuota, qui, sarebbe un buco fra la casella e i colori */}
      <div ref={box} className={cn('transition-[margin] duration-150', isWritten(why) ? '-mb-1' : '-mb-6.5')}>
        <TextField alone label={words.shop} most={MOST} value={typed} onChange={onType} onBlur={() => save(waiting.current)} {...said(why, language)} />
      </div>
      {row('main', 'second')}
      {row('second', 'main')}
    </Frame>
  )
}

/** Perché il nome non va bene. Finché è vuoto, o corto, chi scrive non ha ancora finito: allora si dice piano. */
function said(why: Reason | null, language: ReturnType<typeof useLanguage>): { readonly problem?: string; readonly hint?: string } {
  if (!isWritten(why)) return {}
  const text = sayReason(why, language)
  return why.code === 'name.malformed' && (why.is === 'empty' || why.is === 'short') ? { hint: text } : { problem: text }
}

/** L'insegna vera, com'è sulla facciata: cambia a ogni lettera e a ogni colore. Con un nome che non va bene tiene l'ultimo buono. */
function SignTile({ page: { name: saved, symbol }, name, isGood, colors: { main, second } }: { readonly page: SignPage; readonly name: string; readonly isGood: boolean; readonly colors: Pair }) {
  const { studio, bar } = useShop(), language = useLanguage(), avatar = bar?.avatar, [picture, setPicture] = useState<string | null>(null), [good, setGood] = useState(saved)
  if (isGood && good !== name) setGood(name)
  const front = tidyShopName(good)
  useEffect(() => {
    if (avatar === undefined) return
    let here = true
    studio.draw({ front, symbol, avatar }, { language, main, second }).then((address) => { if (here) setPicture(address) }).catch((error: unknown) => { if (here) report(error) })
    return () => { here = false }
  }, [studio, front, symbol, avatar, language, main, second])
  return (
    <Tile className="p-2">
      <Picture className="h-34 narrow:h-30 low:h-20!">{picture && <span aria-hidden className="absolute inset-0 bg-cover bg-[50%_14%]" style={{ backgroundImage: `url("${picture}")` }} />}</Picture>
    </Tile>
  )
}

interface ColorsProps {
  readonly label: string
  readonly chosen: CompanyTint
  /** Quello dell'altra riga: qui è spento (PA-21, SC-190). */
  readonly taken: CompanyTint
  readonly onPick: (tint: CompanyTint, from: HTMLElement | null) => void
}
/** Uno dei due colori del negozio, fra i sei: accanto c'è il nome di quello scelto. */
function Colors({ label, chosen, taken, onPick }: ColorsProps) {
  const { words } = useTexts(entry).newGame, { sign } = useTexts(cards), box = useRef<HTMLDivElement>(null)
  return (
    <Tile className="flex flex-col gap-2 px-3 pt-2.25 pb-3.25 low:gap-1.5 low:pt-1.75 low:pb-2.75">
      <p className="flex items-baseline justify-between leading-[1.1]"><span className="text-muted-foreground">{label}</span><b className="strong text-lg leading-[1.1]">{words.colors[chosen]}</b></p>
      <div ref={box} role="group" aria-label={label} className="grid grid-cols-6 gap-2.25">
        {COMPANY_TINTS.map((tint) => (
          <Swatch
            key={tint} {...TINTS[tint]} chosen={tint === chosen} name={words.colors[tint]} why={tint === taken ? sign.words.taken : null}
            onClick={() => { if (tint !== chosen) onPick(tint, box.current) }} className="low:h-8"
          />
        ))}
      </div>
    </Tile>
  )
}

/** Dove si legge un rifiuto: sopra ciò che si è toccato. */
const middle = (thing: HTMLElement | null): { x: number; y: number } => {
  const { left, top, width } = thing?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0 }
  return { x: left + width / 2, y: top }
}
