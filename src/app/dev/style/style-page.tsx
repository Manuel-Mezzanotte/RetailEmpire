'use client'

import { useEffect, useRef, useState } from 'react'
import type { WorldEvent } from '@/shared/world'
import type { Order, RunningShop } from '@/stand-in/world'
import { RealShop, runShop } from '@/stand-in/world'
import { createWorld, siteModels } from '@/world'

const QUALITIES = ['high', 'medium', 'low'] as const

/**
 * Il negozio vero in 3D, con le regole finte: cinque clienti, il proprietario, lo scarico. Nell'indirizzo si possono scrivere `quality`,
 * `language`, `walls=high`, `from` (da quanti secondi è aperto) e la vista: `x`, `z`, `distance`, `turn`. Con `hold` si ha in mano un arredo o un
 * pezzo di muro, scritto con il suo nome nel catalogo: R lo gira. Con `late` i modelli che servono dopo l'apertura arrivano solo quando si
 * preme M. La barra spaziatrice ferma il tempo, L cambia lingua; con `still` si parte fermi. Con `game` c'è una partita pronta con le regole
 * vere, e `do` è l'elenco dei suoi ordini: `[[0,{"do":"owner.work",…}]]`, ognuno dopo tanti secondi.
 */
export function StylePage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [says, setSays] = useState('carico…')

  useEffect(() => {
    if (!canvas.current) return
    const asked = new URLSearchParams(location.search), number = (name: string, usual: number): number => Number(asked.get(name) ?? usual)
    let closed = false, shop: RunningShop | null = null
    const missing = new Set<string>()
    const problem = (error: unknown): void => {
      if (closed) return
      setSays(String(error))
      report(error)
    }
    const site = siteModels(), arrival = Promise.withResolvers<void>()
    if (!asked.has('late')) arrival.resolve()
    const world = createWorld(canvas.current, (event: WorldEvent) => {
      if (event.is === 'broken') problem(event.message)
      if (event.is === 'missing') missing.add(event.model)
      shop?.hear(event)
    }, { models: { ...site, load: async (key) => {
      if (shop) await arrival.promise
      return site.load(key)
    } } })
    const quality = QUALITIES.find((name) => name === asked.get('quality')) ?? 'high'
    let language: 'it' | 'en' = asked.get('language') === 'en' ? 'en' : 'it'
    world.settings({ quality, language, calm: false })
    world.view({ floor: 0, walls: asked.get('walls') === 'high' ? 'high' : 'low', from: 'inside', grid: asked.has('grid') })
    const held = asked.get('hold')
    const camera = asked.has('x') ? { x: number('x', 57), z: number('z', 72), distance: number('distance', 24), turn: number('turn', 0.3), floor: 0 } : null
    const game = asked.get('game'), orders = JSON.parse(asked.get('do') ?? '[]') as Order[]
    runShop(world, camera, number('from', 0), problem, game ? new RealShop(game, orders) : undefined).then((running) => {
      if (closed) { running.close(); return }
      shop = running
      if (asked.has('still')) shop.pause(true)
      if (held) world.hold(held.startsWith('structure-') ? { piece: held } : { model: held })
      setSays(missing.size ? `pronto · mancano ${[...missing].join(', ')}` : 'pronto')
    }).catch(problem)

    const key = (event: KeyboardEvent): void => {
      if (event.code === 'KeyR') world.turn()
      if (event.code === 'KeyM') arrival.resolve()
      if (event.code === 'KeyL') world.settings({ quality, language: language = language === 'en' ? 'it' : 'en', calm: false })
      if (event.code !== 'Space' || event.repeat || !shop) return
      event.preventDefault()
      shop.pause(!shop.paused)
    }
    window.addEventListener('keydown', key)
    return () => {
      closed = true
      window.removeEventListener('keydown', key)
      shop?.close()
      world.close()
    }
  }, [])

  return (
    <main style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#cfd8dc' }}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block' }} />
      <output style={{ position: 'absolute', right: 12, bottom: 10, padding: '2px 8px', borderRadius: 6, background: 'rgb(255 255 255 / .8)', font: '12px Archivo, system-ui', color: '#103536', display: says === 'pronto' ? 'none' : undefined }}>{says}</output>
    </main>
  )
}

/** Dove arrivano gli errori di questa pagina (docs/TECNICA.md, 8). */
function report(error: unknown): void { console.error(error) }
