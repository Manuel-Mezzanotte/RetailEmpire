'use client'

import { useEffect, useRef, useState } from 'react'
import symbols from '@/shared/symbols/shop.json'
import { TINTS } from '@/shared/tints'
import type { Studio } from '@/shared/world'
import { createStudio } from '@/world'

/** I sei colori aziendali (PA-21). */
const COMPANY = [24, 25, 26, 27, 28, 29]

/** Da dove si parte: ciò che c'è scritto nell'indirizzo. */
export interface Start { readonly name: string; readonly symbol: number; readonly main: number; readonly second: number }

/** L'insegna cambia a ogni lettera, come in «Nuova partita». */
export function PicturesPage({ start }: { readonly start: Start }) {
  const studio = useRef<Studio | null>(null)
  const [name, setName] = useState(start.name), [symbol, setSymbol] = useState(start.symbol), [main, setMain] = useState(start.main), [second, setSecond] = useState(start.second)
  const [sign, setSign] = useState({ address: '', took: 0 })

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
    </main>
  )
}

/** Dove arrivano gli errori di questa pagina (docs/TECNICA.md, 8). */
function report(error: unknown): void { console.error(error) }
