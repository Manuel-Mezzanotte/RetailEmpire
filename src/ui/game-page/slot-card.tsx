'use client'

import { cn } from 'cn'
import { CloudCheck, CloudOff, CloudUpload, Save, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { SavesClient, SavesState, ShownCopy, SlotsView } from '@/save/client'
import { pictureType, type SlotNumber } from '@/shared/saves'
import { DARK_INK, TINTS } from '@/shared/tints'
import { format, saves } from '@/text'
import { useLanguage, useTexts } from '../language'
import { BareButton } from '../parts/button'
import { ConfirmPlace } from '../parts/confirm'
import { Icon } from '../parts/icon'
import { ShortName } from '../parts/product-tiles'
import { ShopSymbol } from '../parts/shop-symbol'
import { report } from '../report'
import { copyIn, madeAt, realMoment } from './copies'
import type { OpeningCopy, WhyShut } from './opening'
import { OpeningProblem } from './questions'

export const SLOTS = [1, 2, 3] as const satisfies readonly SlotNumber[]

/** I tre slot affiancati (SC-24, SC-151). Prendono l'altezza che resta nella pagina: chi li mette sta in una colonna alta giusta. */
export function Slots({ children }: { readonly children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-[minmax(0,1fr)] gap-4.5">{children}</div>
}

interface SlotCardProps {
  readonly slot: SlotNumber
  /** Che cosa c'è negli slot; null se non si sa. */
  readonly view: SlotsView | null
  readonly client: Pick<SavesClient, 'picture'>
  /** Se di una copia che il sito ha già si legge anche «Salvato». Dove la parola è scritta in alto non serve. */
  readonly tellSaved?: boolean
  /** Se una copia che il sito non ha ancora è in viaggio: «In attesa», e non «Da sincronizzare» (PA-103). */
  readonly sending?: boolean
  /** La domanda che prende il posto di ciò che c'è (SC-05). */
  readonly question?: ReactNode
  /** Ciò che si può farne: i pulsanti in fondo. */
  readonly children?: ReactNode
}

/** Uno slot: l'immagine del negozio e le voci di PA-87. Lo slot 1 porta sempre il nome del negozio; una copia fatta a mano il suo o, se non l'ha, il momento (PA-92). */
export function SlotCard({ slot, view, client, tellSaved = false, sending = false, question, children }: SlotCardProps) {
  const { words } = useTexts(saves).slots, name = words.slot({ slot }), copy = copyIn(view, slot)
  return (
    <section aria-label={name} className={cn('flex min-w-0 flex-col rounded-[22px] p-2.5 pb-4 low:p-2 low:pb-2.5', copy || question ? 'tile' : 'border-4 border-dashed border-dash bg-white/35')}>
      <ConfirmPlace confirm={question && <div className="scrolls min-h-0 px-2 py-1.5">{question}</div>} className="flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
        <div className="flex h-full flex-col gap-3.5 low:gap-2.25">
          {copy
            ? (
              <>
                <div className="relative min-h-0 flex-1">
                  <Picture slot={slot} copy={copy} client={client} />
                  <p className="absolute top-2 left-2 rounded-[10px] low:top-2.5 low:left-2.5 bg-white px-3 py-1 text-[17px] leading-[1.3] font-semibold shadow-[0_3px_0_var(--color-edge)]">{name}</p>
                </div>
                <Facts slot={slot} copy={copy} at={madeAt(view, copy)} state={copy.savedAt === null ? (sending ? 'waiting' : 'unsynced') : tellSaved ? 'saved' : null} />
              </>
            )
            : <p className="grid flex-1 place-items-center text-[27px] font-semibold text-muted-on-tray">{words.empty}</p>}
          {children}
        </div>
      </ConfirmPlace>
    </section>
  )
}

interface FactsProps {
  readonly slot: SlotNumber
  readonly copy: ShownCopy
  readonly at: string | null
  readonly state: SavesState['word'] | null
}
/** Il nome, il negozio, il momento, il saldo, e la data vera nell'ora di questo computer. */
function Facts({ slot, copy: { name, summary }, at, state }: FactsProps) {
  const { words } = useTexts(saves).slots, { money } = format[useLanguage()], { shop, balance } = summary
  return (
    <div className="px-2 text-lg leading-[1.3] whitespace-nowrap low:px-1 low:text-base low:leading-[1.3]">
      <h2><ShortName most={21} className="text-[27px] leading-[1.1] tracking-[-0.02em] low:text-[21px] low:leading-[1.1]">{slot === 1 ? shop : (name ?? words.unnamed(summary))}</ShortName></h2>
      {slot !== 1 && <p className="truncate">{shop}</p>}
      <p>{words.moment(summary)}</p>
      <p className="mt-1.25 flex items-center justify-between gap-3 low:gap-1.5">
        <b className="strong text-[23px] low:text-xl">{money(balance)}</b>
        {state && <StateWord word={state} className="low:gap-1 low:tracking-[-0.02em]" />}
      </p>
      {at && <time dateTime={at} className="block text-muted-foreground">{words.date(realMoment(at))}</time>}
    </div>
  )
}

/** Le tre parole di PA-103, ognuna con la sua nuvola. */
const LOOKS = {
  saved: { icon: CloudCheck, tone: 'text-gain' },
  waiting: { icon: CloudUpload, tone: 'text-muted-foreground' },
  unsynced: { icon: CloudOff, tone: 'text-warning' },
} as const satisfies Record<SavesState['word'], unknown>

export function StateWord({ word, className }: { readonly word: SavesState['word']; readonly className?: string }) {
  const { words } = useTexts(saves).state, { icon, tone } = LOOKS[word]
  return <span className={cn('inline-flex items-center gap-1.75 font-semibold whitespace-nowrap', tone, className)}><Icon of={icon} />{words[word]}</span>
}

interface SlotActionsProps {
  readonly slot: SlotNumber
  /** Se c'è una copia da aprire. */
  readonly full: boolean
  /** Perché quella copia non si apre, se lo si sa già: si legge al posto di «Carica» (PA-119). */
  readonly why?: WhyShut | null
  /** Che cosa è andato male l'ultima volta. */
  readonly problem?: OpeningCopy['problem']
  /** Se si aspetta che si apra. */
  readonly opening: boolean
  /** Si aspetta qualcosa, qui o in un altro slot: intanto non si preme altro. */
  readonly busy: boolean
  /** Quello blu è uno solo in tutta la pagina. */
  readonly tone?: 'main' | 'quiet'
  readonly onLoad: () => void
  /** «Elimina» (PA-98): il cestino. */
  readonly onErase: () => void
  /** «Salva qui», mentre si gioca; `saving`: la copia sta nascendo. */
  readonly onSave?: () => void
  readonly saving?: boolean
}
const BUTTON = 'h-13.5 rounded-2xl px-2 text-xl leading-tight low:h-11 low:gap-1.5 low:text-[17px] low:leading-tight'

/** In fondo a uno slot: «Salva qui», «Carica», o perché non si può, e il cestino. Mentre si aspetta resta solo ciò che si è premuto. */
export function SlotActions({ slot, full, why, problem = null, opening, busy, tone, onLoad, onErase, onSave, saving = false }: SlotActionsProps) {
  const { load, slots: { buttons }, page, erase } = useTexts(saves), loads = full && !why, alone = opening || saving
  return (
    <>
      <OpeningProblem problem={problem} />
      {why && <p className="px-2 leading-snug text-balance text-muted-foreground low:px-1">{load.refusals[why]}</p>}
      <div
        className={cn('grid gap-2.5 px-0.5 pb-1.5 empty:hidden low:gap-1.75', alone || !full ? 'grid-cols-1' : onSave && loads ? 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_52px]' : 'grid-cols-[minmax(0,1fr)_58px] low:grid-cols-[minmax(0,1fr)_46px]')}
      >
        {onSave && !opening && <BareButton icon={Save} off={busy} doing={saving ? page.buttons.saving : null} onClick={onSave} className={BUTTON}>{page.buttons.saveHere}</BareButton>}
        {loads && !saving && <BareButton tone={tone} off={busy} doing={opening ? load.buttons.opening : null} onClick={onLoad} className={BUTTON}>{buttons.load}</BareButton>}
        {full && !alone && <BareButton tone="danger" label={erase.words.slot({ slot })} off={busy} onClick={onErase} className={cn(BUTTON, 'col-start-[-2] px-0')}><Icon of={Trash2} size={22} /></BareButton>}
      </div>
    </>
  )
}

/** Il negozio com'era in quel momento. Finché l'immagine non arriva, o se non c'è, si vedono il suo colore e il suo simbolo. */
function Picture({ slot, copy, client }: Pick<SlotCardProps, 'slot' | 'client'> & { readonly copy: ShownCopy }) {
  const picture = usePicture(client, slot, copy), { symbol, main } = copy.summary, { color, ink } = TINTS[main]
  return (
    <div aria-hidden className="absolute inset-0 grid place-items-center overflow-hidden rounded-[14px]" style={{ background: color, color: ink === 'white' ? '#fff' : DARK_INK }}>
      <ShopSymbol symbol={symbol} size={72} />
      {/* eslint-disable-next-line @next/next/no-img-element -- è un indirizzo di questa pagina, non un file da scaricare */}
      {picture && <img src={picture} alt="" className="absolute inset-0 size-full object-cover transition-opacity duration-200 starting:opacity-0" />}
    </div>
  )
}
/** L'indirizzo dell'immagine di una copia; null finché non arriva. Quella di prima si tiene finché non c'è la nuova: lo slot 1 cambia da solo, e lampeggerebbe. */
export function usePicture(client: SlotCardProps['client'], slot: SlotNumber, { save, picture }: ShownCopy): string | null {
  const [shown, setShown] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    let over = false
    const image = picture ? client.picture(slot, save) : Promise.resolve(null)
    image.then((bytes) => (bytes && imageOf(bytes))).catch((error: unknown) => {
      if (!over) report(error)
      return null
    }).then((ready) => {
      if (!over) setShown(ready)
      else if (ready) URL.revokeObjectURL(ready.src)
    }).catch(report)
    return () => { over = true }
  }, [client, slot, save, picture])
  useEffect(() => () => { if (shown) URL.revokeObjectURL(shown.src) }, [shown])
  return shown?.src ?? null
}
/** L'immagine già letta: se la pagina si chiude appena compare, rilasciarne l'indirizzo non ferma il browser a metà. */
async function imageOf(bytes: Uint8Array<ArrayBuffer>): Promise<HTMLImageElement | null> {
  const type = pictureType(bytes)
  if (!type) return null
  const image = new Image()
  image.src = URL.createObjectURL(new Blob([bytes], { type }))
  try {
    await image.decode()
  } catch (error) {
    URL.revokeObjectURL(image.src)
    throw error
  }
  return image
}
