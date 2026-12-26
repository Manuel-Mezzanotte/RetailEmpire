'use client'

import { cn } from 'cn'
import { useEffect, useState, type ReactNode } from 'react'
import type { SavesClient, ShownCopy } from '@/save/client'
import { pictureType, type SlotNumber } from '@/shared/saves'
import { DARK_INK, TINTS } from '@/shared/tints'
import { format, saves } from '@/text'
import { useLanguage, useTexts } from '../language'
import { ConfirmPlace } from '../parts/confirm'
import { ShopSymbol } from '../parts/shop-symbol'
import { report } from '../report'
import { realMoment } from './copies'

export const SLOTS = [1, 2, 3] as const satisfies readonly SlotNumber[]

/** I tre slot affiancati (SC-24, SC-151). */
export function Slots({ children }: { readonly children: ReactNode }) {
  return <div className="grid min-h-0 grid-cols-3 gap-[clamp(16px,16px+(100vw-1280px)*.025,32px)]">{children}</div>
}

interface SlotCardProps {
  readonly slot: SlotNumber
  /** Che cosa c'è dentro; null se è vuoto. */
  readonly copy: ShownCopy | null
  readonly client: Pick<SavesClient, 'picture'>
  /** La domanda che prende il posto di ciò che c'è (SC-05). */
  readonly question?: ReactNode
  /** Ciò che si può farne: i pulsanti in fondo. */
  readonly children?: ReactNode
}

/** Uno slot: l'immagine del negozio e le voci di PA-87. Lo slot 1 porta sempre il nome del negozio; una copia fatta a mano il suo o, se non l'ha, il momento (PA-92). */
export function SlotCard({ slot, copy, client, question, children }: SlotCardProps) {
  const { words } = useTexts(saves).slots, name = words.slot({ slot })
  return (
    // un nome senza spazi va a capo lo stesso: il riquadro non si allarga
    <section aria-label={name} className={cn('flex min-w-0 flex-col rounded-2xl border border-border p-4 text-card-foreground wrap-anywhere', copy ? 'bg-card' : 'border-dashed border-input bg-card/40')}>
      <ConfirmPlace confirm={question} className="flex-1 grid-cols-1">
        <div className="flex h-full flex-col gap-3">
          {copy && <Picture slot={slot} copy={copy} client={client} />}
          <div>
            <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground"><span>{name}</span>{copy && <SavedAt at={copy.savedAt} />}</p>
            {copy && <Facts slot={slot} copy={copy} />}
          </div>
          {!copy && <p className="grid flex-1 place-items-center text-lg text-muted-foreground">{words.empty}</p>}
          {children && <div className="mt-auto flex flex-col gap-2">{children}</div>}
        </div>
      </ConfirmPlace>
    </section>
  )
}

function Facts({ slot, copy: { name, summary } }: { readonly slot: SlotNumber; readonly copy: ShownCopy }) {
  const { words } = useTexts(saves).slots, { money } = format[useLanguage()], { shop, balance } = summary
  return (
    <>
      <h2 className="text-lg font-semibold">{slot === 1 ? shop : (name ?? words.unnamed(summary))}</h2>
      {slot !== 1 && <p>{shop}</p>}
      <p className="flex flex-wrap justify-between gap-x-3"><span>{words.moment(summary)}</span><span className="font-semibold">{money(balance)}</span></p>
    </>
  )
}

/** La data vera in cui il sito l'ha confermata, nell'ora di questo computer. Finché non l'ha fatto la copia è solo qui (SC-24). */
function SavedAt({ at }: { readonly at: string | null }) {
  const { words } = useTexts(saves).slots
  return at ? <time dateTime={at}>{words.date(realMoment(at))}</time> : <span className="font-semibold text-warning">{words.unsynced}</span>
}

/** Il negozio com'era in quel momento. Finché l'immagine non arriva, o se non c'è, si vedono il suo colore e il suo simbolo. */
function Picture({ slot, copy, client }: Pick<SlotCardProps, 'slot' | 'client'> & { readonly copy: ShownCopy }) {
  const picture = usePicture(client, slot, copy), { symbol, main } = copy.summary, { color, ink } = TINTS[main]
  return (
    <div aria-hidden className="relative grid aspect-video max-h-(--slot-picture) w-full place-items-center overflow-hidden rounded-xl" style={{ background: color, color: ink === 'white' ? '#fff' : DARK_INK }}>
      <ShopSymbol symbol={symbol} size={56} />
      {/* eslint-disable-next-line @next/next/no-img-element -- è un indirizzo di questa pagina, non un file da scaricare */}
      {picture && <img src={picture} alt="" className="absolute inset-0 size-full object-cover transition-opacity duration-200 starting:opacity-0" />}
    </div>
  )
}
/** L'indirizzo dell'immagine di una copia; null finché non arriva. Quella di prima si tiene finché non c'è la nuova: lo slot 1 cambia da solo, e lampeggerebbe. */
function usePicture(client: SlotCardProps['client'], slot: SlotNumber, { save, picture }: ShownCopy): string | null {
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => {
    let over = false
    const image = picture ? client.picture(slot, save) : Promise.resolve(null)
    image.catch((error: unknown) => {
      if (!over) report(error)
      return null
    }).then((bytes) => {
      const type = bytes && pictureType(bytes)
      if (!over) setAddress(bytes && type ? URL.createObjectURL(new Blob([bytes], { type })) : null)
    }).catch(report)
    return () => { over = true }
  }, [client, slot, save, picture])
  useEffect(() => () => { if (address) URL.revokeObjectURL(address) }, [address])
  return address
}
