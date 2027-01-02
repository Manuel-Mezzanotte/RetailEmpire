'use client'

import { useEffect, useRef, useState } from 'react'
import { lot } from '@/shared/basics'
import type { PaintSpot } from '@/shared/commands'
import type { WorldEvent } from '@/shared/world'
import type { Order, Posed, RunningShop } from '@/stand-in/world'
import { PosedShop, RealShop, runShop, stillShop } from '@/stand-in/world'
import { createWorld, siteModels } from '@/world'

const QUALITIES = ['high', 'medium', 'low'] as const

/**
 * Il negozio vero in 3D, con le regole finte: cinque clienti, il proprietario, lo scarico. Nell'indirizzo si possono scrivere `quality`,
 * `language`, `walls=high`, `outside` (l'edificio chiuso; V lo riapre e lo richiude), `from` (da quanti secondi è aperto) e la vista: `x`, `z`, `distance`, `turn`. Con `hold` si ha in mano un arredo o un
 * pezzo di muro, scritto con il suo nome nel catalogo: R lo gira. Con `late` i modelli che servono dopo l'apertura arrivano solo quando si
 * preme M. La barra spaziatrice ferma il tempo, L cambia lingua; con `still` si parte fermi. Con `game` c'è una partita pronta con le regole
 * vere. Con `brush` si dipinge: `walls` le pareti, `floor` il pavimento, `dropper` è il contagocce; `tint` è il numero della tinta, `whole`
 * prende tutta la stanza, Invio applica ed Esc lascia perdere. `remove=col,riga,lato` è «Demolisci» su quel bordo, contando dal lotto. `do` è l'elenco dei suoi ordini: `[[0,{"do":"owner.work",…}]]`, ognuno dopo tanti secondi.
 * Con `people`, accanto a `game`, al posto delle persone della partita ci sono quelle scritte lì, ferme, in cammino o che prendono qualcosa: `[{"profile":"student","look":0,"x":57,"z":72,"turn":0,"holds":"basket","fill":2}]`.
 * Chi prende: `"takes":{"furniture":69,"shelf":1,"units":9,"since":2}`, con il numero dell'arredo nella partita.
 */
export function StylePage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [says, setSays] = useState('carico…')

  useEffect(() => {
    if (!canvas.current) return
    const asked = new URLSearchParams(location.search), number = (name: string, usual: number): number => Number(asked.get(name) ?? usual)
    let closed = false, shop: RunningShop | null = null
    const missing = new Set<string>(), painted: PaintSpot[] = []
    let tint: number | null = asked.has('tint') ? number('tint', 0) : null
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
      if (event.is === 'brush') world.preview({ spots: painted.push(...event.spots) ? [...painted] : painted, tint })
      if (event.is === 'tint') { tint = event.tint; world.hold({ brush: 'walls', whole: asked.has('whole') }) }
      shop?.hear(event)
    }, { models: { ...site, load: async (key) => {
      if (shop) await arrival.promise
      return site.load(key)
    } } })
    const quality = QUALITIES.find((name) => name === asked.get('quality')) ?? 'high'
    let language: 'it' | 'en' = asked.get('language') === 'en' ? 'en' : 'it'
    world.settings({ quality, language, calm: false })
    let from: 'inside' | 'outside' = asked.has('outside') ? 'outside' : 'inside'
    const look = (): void => { world.view({ floor: 0, walls: asked.get('walls') === 'high' ? 'high' : 'low', from, grid: asked.has('grid') }) }
    look()
    const held = asked.get('hold'), brush = asked.get('brush')
    const camera = asked.has('x') ? { x: number('x', 57), z: number('z', 72), distance: number('distance', 24), turn: number('turn', 0.3), floor: 0 } : null
    const game = asked.get('game'), posed = asked.get('people'), orders = JSON.parse(asked.get('do') ?? '[]') as Order[]
    runShop(world, camera, number('from', 0), problem, game && posed ? new PosedShop(stillShop(game), JSON.parse(posed) as Posed[]) : game ? new RealShop(game, orders) : undefined).then((running) => {
      if (closed) { running.close(); return }
      shop = running
      if (asked.has('still')) shop.pause(true)
      if (!game) for (const [, command] of orders) shop.apply(command)
      if (held) world.hold(held.startsWith('structure-') ? { piece: held } : { model: held })
      const [col, row, side] = (asked.get('remove') ?? '').split(',')
      if (side) world.preview({ remove: { ...lot(Number(col), Number(row)), side: side === 'west' ? 'west' : 'north' } })
      if (brush) world.hold(brush === 'dropper' ? { dropper: true } : { brush: brush === 'floor' ? 'floor' : 'walls', whole: asked.has('whole') })
      setSays(missing.size ? `pronto · mancano ${[...missing].join(', ')}` : 'pronto')
    }).catch(problem)

    const key = (event: KeyboardEvent): void => {
      if (event.code === 'KeyR') world.turn()
      if (event.code === 'KeyM') arrival.resolve()
      if (event.code === 'KeyV') { from = from === 'inside' ? 'outside' : 'inside'; look() }
      if (event.code === 'Enter' && painted.length && shop) {
        shop.apply({ do: 'paint', spots: painted.splice(0), tint })
        world.preview(null)
      }
      if (event.code === 'Escape') { painted.length = 0; world.preview(null); world.hold(null) }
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
