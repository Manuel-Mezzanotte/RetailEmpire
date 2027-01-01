'use client'

import { useEffect, useRef, useState } from 'react'
import { BUILT_PHASE, FURNITURE, PRODUCTS, STRUCTURE, SUPPLIES, asWritten } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import symbols from '@/shared/symbols/shop.json'
import { TINTS } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { createStudio } from '@/world'

/** I sei colori aziendali (PA-21). */
const COMPANY = [24, 25, 26, 27, 28, 29]
/** Gli arredi di «Costruisci», nell'ordine del catalogo: quelli di una famiglia stanno vicini, e si confrontano le misure. */
const BUILT = asWritten(FURNITURE.filter(({ phase, stands }) => phase <= BUILT_PHASE && stands !== 'yard'))
/** I pezzi di muro, per «Strutture». */
const WALLS = asWritten(STRUCTURE.filter(({ paidBy, phase }) => paidBy.includes('edge') && phase <= BUILT_PHASE))
/** Ciò che si compra in «Ordina»: i prodotti, reparto per reparto, e i materiali. */
const SOLD = [...asWritten(PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE)), ...SUPPLIES.filter(({ phase }) => phase <= BUILT_PHASE)]
const TILES = [...BUILT, ...WALLS, ...SOLD], ALL = [...asWritten(FURNITURE), ...asWritten(PRODUCTS), ...SUPPLIES]
type Language = Parameters<Studio['draw']>[1]['language']

/** Da dove si parte: ciò che c'è scritto nell'indirizzo. */
export interface Start { readonly name: string; readonly symbol: number; readonly main: number; readonly second: number; readonly all: boolean }

interface Drawn { readonly address: string; readonly took: number }

/** L'insegna cambia a ogni lettera, come in «Nuova partita»; sotto, le miniature di «Costruisci» e di «Ordina», e quella grande di una. */
export function PicturesPage({ start }: { readonly start: Start }) {
  const studio = useRef<Studio | null>(null), shown = start.all ? ALL : TILES, [language, setLanguage] = useState<Language>('it')
  const [name, setName] = useState(start.name), [symbol, setSymbol] = useState(start.symbol), [main, setMain] = useState(start.main), [second, setSecond] = useState(start.second)
  const [sign, setSign] = useState<Drawn>({ address: '', took: 0 }), [tiles, setTiles] = useState<ReadonlyMap<CatalogId, Drawn>>(new Map())
  const [open, setOpen] = useState<CatalogId>(BUILT[0].id), [large, setLarge] = useState<Drawn>({ address: '', took: 0 })

  useEffect(() => {
    const opened = studio.current = createStudio()
    return () => opened.close()
  }, [])
  useEffect(() => {
    let here = true
    const asked = performance.now()
    studio.current?.draw({ front: name, symbol, avatar: 0 }, { language, main, second }).then((address) => { if (here) setSign({ address, took: Math.round(performance.now() - asked) }) }).catch(report)
    return () => { here = false }
  }, [name, symbol, language, main, second])

  useEffect(() => {
    let here = true
    const asked = performance.now()
    for (const { id } of shown) studio.current?.draw({ model: id }, { language, main, second }).then((address) => { if (here) setTiles((before) => new Map(before).set(id, { address, took: Math.round(performance.now() - asked) })) }).catch(report)
    return () => { here = false }
  }, [shown, language, main, second])
  useEffect(() => {
    let here = true
    const asked = performance.now()
    studio.current?.draw({ model: open }, { language, main, second, large: true }).then((address) => { if (here) setLarge({ address, took: Math.round(performance.now() - asked) }) }).catch(report)
    return () => { here = false }
  }, [open, language, main, second])

  const choose = (label: string, value: number, set: (value: number) => void, options: readonly (readonly [number, string])[]) => (
    <label>{label} <select value={value} onChange={(event) => set(Number(event.target.value))}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
  )
  const tints = COMPANY.map((tint) => [tint, TINTS[tint].color] as const)
  return (
    <main style={{ minHeight: '100vh', padding: 24, background: '#eef2f2', color: '#103536', font: '15px Archivo, system-ui' }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
        <label>Nome <input value={name} maxLength={24} onChange={(event) => setName(event.target.value)} /></label>
        {choose('Simbolo', symbol, setSymbol, Object.keys(symbols).map((key, i) => [i, key]))}
        {choose('Principale', main, setMain, tints)}
        {choose('Secondario', second, setSecond, tints)}
        <button onClick={() => setLanguage(language === 'it' ? 'en' : 'it')}>{language === 'it' ? 'Italiano' : 'English'}</button>
        <output>{sign.address ? `pronto · ${sign.took} ms` : 'disegno…'}</output>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- l'indirizzo è dello studio, non del sito */}
      {sign.address && <img src={sign.address} alt="" width={1050} height={700} decoding="sync" style={{ borderRadius: 16, display: 'block' }} />}
      <div data-tiles={tiles.size} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24, width: 1050 }}>
        {shown.map(({ id, name: names }) => {
          const tile = tiles.get(id)
          return (
            <button key={id} onClick={() => setOpen(id)} style={{ width: 201, padding: 8, background: '#fff', borderRadius: 12, textAlign: 'left' }}>
              <span role="img" aria-label={names.it} data-model={id} style={{ ...PICTURE, height: 185, backgroundImage: tile && `url(${tile.address})` }} />
              {names.it} {tile && `· ${tile.took} ms`}
            </button>
          )
        })}
      </div>
      <span role="img" aria-label="grande" data-large={large.address ? open : ''} style={{ ...PICTURE, width: 384, height: 384, marginTop: 24, backgroundImage: large.address ? `url(${large.address})` : undefined }} />
      {large.took} ms
    </main>
  )
}

/** Come le mostra il tablet: tutte intere, su un fondo appena colorato. */
const PICTURE = { display: 'block', borderRadius: 10, background: '#e3eaea center / contain no-repeat' } as const

/** Dove arrivano gli errori di questa pagina (docs/TECNICA.md, 8). */
function report(error: unknown): void { console.error(error) }
