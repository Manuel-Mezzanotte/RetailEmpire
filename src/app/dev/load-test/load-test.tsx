'use client'
import { useEffect, useRef, useState } from 'react'
import type { World } from '../../../shared/world'
import { fullPlan } from '../../../stand-in/world'
import { createWorld } from '../../../world'

interface Picture { readonly address: string; readonly weight: number; readonly kind: string; readonly time: number }

/**
 * Il negozio pieno di CO-E7, da guardare. Le misure le legge `npm run world:limits`. Nell'indirizzo si possono scrivere `quality` e la vista:
 * `x`, `z`, `distance`, `turn`. P fa l'immagine di uno slot (PA-87) e dice di che tipo è, quanti byte pesa e in quanti millesimi è pronta.
 */
export function LoadTest() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [says, setSays] = useState('carico…')
  const [picture, setPicture] = useState<Picture | null>(null)
  useEffect(() => {
    if (!canvas.current) return
    const asked = new URLSearchParams(window.location.search), quality = asked.get('quality')
    const world: World = createWorld(canvas.current, (event) => {
      if (event.is === 'missing') setSays((before) => `${before} · manca ${event.model}`)
      if (event.is === 'broken') setSays(event.message)
    })
    world.settings({ quality: quality === 'high' || quality === 'low' ? quality : 'medium', language: 'it', calm: false })
    const at = (name: string, usual: number): number => Number(asked.get(name) ?? usual)
    const view = asked.has('x') ? { x: at('x', 60), z: at('z', 76), distance: at('distance', 28), turn: at('turn', 0), floor: 0 } : null
    const problem = (error: unknown): void => { setSays(String(error)); throw error }
    world.open(fullPlan(), view).then(() => setSays((before) => before.replace('carico…', 'pronto')), problem)
    const key = (event: KeyboardEvent): void => {
      if (event.code !== 'KeyP') return
      const since = performance.now()
      world.picture().then((bytes) => {
        const time = Math.round(performance.now() - since)
        if (!bytes) { setSays('l’immagine non è riuscita'); return }
        setPicture((before) => {
          if (before) URL.revokeObjectURL(before.address)
          // il tipo si legge dalle prime lettere, come fa il sito
          const kind = String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' ? 'WebP' : bytes[0] === 0xff && bytes[1] === 0xd8 ? 'JPEG' : '?'
          return { address: URL.createObjectURL(new Blob([bytes])), weight: bytes.length, kind, time }
        })
      }).catch(problem)
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      world.close()
    }
  }, [])
  return (
    <>
      <canvas ref={canvas} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <output style={{ position: 'fixed', left: 8, bottom: 8, font: '12px system-ui', background: '#ffffffcc', padding: '4px 8px', borderRadius: 6 }}>{says}</output>
      {picture && (
        <figure style={{ position: 'fixed', right: 8, bottom: 8, margin: 0, padding: 6, background: '#ffffff', borderRadius: 6, font: '12px system-ui' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- sta nella memoria del browser: non c'è niente da ottimizzare */}
          <img src={picture.address} alt="L’immagine dello slot" data-weight={picture.weight} style={{ display: 'block' }} />
          <figcaption>{picture.kind} · {picture.weight} byte · {picture.time} ms</figcaption>
        </figure>
      )}
    </>
  )
}
