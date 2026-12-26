'use client'

import { useEffect, useRef, useState } from 'react'
import { BUILT_PHASE, FURNITURE, asWritten } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import symbols from '@/shared/symbols/shop.json'
import { TINTS } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { createStudio } from '@/world'

/** I sei colori aziendali (PA-21). */
const COMPANY = [24, 25, 26, 27, 28, 29]
/** Gli arredi di «Costruisci», nell'ordine del catalogo: quelli di una famiglia stanno vicini, e si confrontano le misure. */
const BUILT = asWritten(FURNITURE.filter(({ phase, stands }) => phase <= BUILT_PHASE && stands !== 'yard')), ALL = asWritten(FURNITURE)

/** Da dove si parte: ciò che c'è scritto nell'indirizzo. */
export interface Start { readonly name: string; readonly symbol: number; readonly main: number; readonly second: number; readonly all: boolean }

interface Drawn { readonly address: string; readonly took: number }

/** L'insegna cambia a ogni lettera, come in «Nuova partita»; sotto, le miniature degli arredi come in «Costruisci», e quella grande di uno. */
export function PicturesPage({ start }: { readonly start: Start }) {
  const studio = useRef<Studio | null>(null), shown = start.all ? ALL : BUILT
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
    studio.current?.draw({ front: name, symbol, avatar: 0 }, { language: 'it', main, second }).then((address) => { if (here) setSign({ address, took: Math.round(performance.now() - asked) }) }).catch(report)
    return () => { here = false }
  }, [name, symbol, main, second])

  useEffect(() => {
    let here = true
    const asked = performance.now()
    for (const { id } of shown) studio.current?.draw({ model: id }, { language: 'it', main, second }).then((address) => { if (here) setTiles((before) => new Map(before).set(id, { address, took: Math.round(performance.now() - asked) })) }).catch(report)
    return () => { here = false }
  }, [shown, main, second])
  useEffect(() => {
    let here = true
    const asked = performance.now()
    studio.current?.draw({ model: open }, { language: 'it', main, second, large: true }).then((address) => { if (here) setLarge({ address, took: Math.round(performance.now() - asked) }) }).catch(report)
    return () => { here = false }
  }, [open, main, second])

  const choose = (label: string, value: number, set: (value: number) => void, options: readonly (readonly [number, string])[]) => (
    <label>{label} <select value={value} onChange={(event) => set(Number(event.target.value))}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
  )
  const tints = COMPANY.map((tint) => [tint, TINTS[tint].color] as const)
  return (
    <main style={{ minHeight: '100vh', padding: 24, background: '#eef2f2', color: '#103536', font: '15px Archivo, system-ui' }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
        <label>Nome <input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} /></label>
        {choose('Simbolo', symbol, setSymbol, Object.keys(symbols).map((key, i) => [i, key]))}
        {choose('Principale', main, setMain, tints)}
        {choose('Secondario', second, setSecond, tints)}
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
