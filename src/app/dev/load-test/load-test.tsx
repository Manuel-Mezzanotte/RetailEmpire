'use client'
import { useEffect, useRef, useState } from 'react'
import type { World } from '../../../shared/world'
import { fullPlan } from '../../../stand-in/world'
import { createWorld } from '../../../world'

/** Il negozio pieno di CO-E7, da guardare. Le misure le legge `npm run world:limits`. */
export function LoadTest() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [says, setSays] = useState('carico…')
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
    world.open(fullPlan(), view).then(() => setSays((before) => before.replace('carico…', 'pronto')), (error: unknown) => { setSays(String(error)); throw error })
    return () => world.close()
  }, [])
  return (
    <>
      <canvas ref={canvas} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <output style={{ position: 'fixed', left: 8, bottom: 8, font: '12px system-ui', background: '#ffffffcc', padding: '4px 8px', borderRadius: 6 }}>{says}</output>
    </>
  )
}
