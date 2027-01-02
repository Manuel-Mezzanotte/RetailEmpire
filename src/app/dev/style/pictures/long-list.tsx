'use client'

import { useEffect, useState } from 'react'
import { FURNITURE, PRODUCTS, asWritten } from '@/catalog'
import { COMPANY_TINTS } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { Catalog, Miniature, PicturesFrom, drawAhead } from '@/ui'
import { createStudio } from '@/world'

/** Tutto il catalogo, anche quello delle fasi dopo: quasi cinquecento tessere, più di quante ne avrà mai un elenco del gioco. */
const ALL = [...asWritten(FURNITURE), ...asWritten(PRODUCTS)].map(({ id }) => id)
const COMPANY = { symbol: 0, main: COMPANY_TINTS[0], second: COMPANY_TINTS[1] }

/**
 * Un elenco lungo, con le stesse tessere e lo stesso riquadro che scorre di «Costruisci». Si vede quali miniature chiede mentre scorre, e quali
 * lo studio disegna davvero: in `window.pictures`, nell'ordine. Con `ahead` intanto si prepara tutto, come appena entrati in una partita.
 */
export function LongList({ ahead }: { readonly ahead: boolean }) {
  const [told] = useState<Told>({ asked: [], ready: [] }), [from] = useState(() => ({ studio: watched(createStudio(), told), company: COMPANY })), [open, setOpen] = useState(true)
  useEffect(() => { window.pictures = told }, [told])
  useEffect(() => (ahead ? drawAhead(from.studio, COMPANY, 'it', () => Promise.resolve(ALL.map((model) => ({ model })))) : undefined), [ahead, from])
  return (
    <PicturesFrom value={from}>
      <main className="flex h-dvh flex-col gap-3 bg-tray p-6">
        <button onClick={() => setOpen(!open)}>{open ? 'Chiudi' : 'Apri'}</button>
        {open && <Catalog columns="build">{ALL.map((model) => <li key={model} className="tile p-2.25"><Miniature model={model} className="h-32" /></li>)}</Catalog>}
      </main>
    </PicturesFrom>
  )
}

interface Told { readonly asked: string[]; readonly ready: string[] }
declare global { interface Window { pictures?: Told } }

/** Segna ciò che si chiede perché sta per vedersi, e ogni immagine pronta. */
function watched(studio: Studio, told: Told): Studio {
  return {
    ...studio,
    draw: async (what, how) => {
      const name = 'model' in what ? what.model : ''
      if (!how.ahead) told.asked.push(name)
      const address = await studio.draw(what, how)
      if (!told.ready.includes(name)) told.ready.push(name)
      return address
    },
  }
}
