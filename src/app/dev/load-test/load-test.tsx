'use client'
import { useEffect, useRef, useState } from 'react'
import { BUILT_PHASE, FURNITURE, PRODUCTS, STEP } from '../../../catalog'
import { COMPANY_TINTS } from '../../../shared/tints'
import { stillShop } from '../../../stand-in/world'
import { drawAhead } from '../../../ui'
import { Gauge, createStudio } from '../../../world'
import { countCardMemory } from './card-memory'
import { SCENES, borrowed, crowded, fullShop, measure, type Measures, type SceneName } from './measure'

interface Picture { readonly address: string; readonly weight: number; readonly kind: string; readonly time: number }

const MB = 1024 * 1024
/** Le miniature di ciò che si può comprare, preparate una volta dopo l'altra: a ogni giro cambiano i colori, se no sarebbero già pronte. */
const DRAWN = [...PRODUCTS, ...FURNITURE.filter(({ stands }) => stands !== 'yard')].filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => ({ model: id })), ROUND = 5000
function keepDrawing(): () => void {
  const studio = createStudio()
  let round = 0, stop = (): void => {}
  const go = (): void => {
    stop()
    stop = drawAhead(studio, { symbol: 0, main: COMPANY_TINTS[round % 6], second: COMPANY_TINTS[(round + 1) % 6] }, 'it', () => Promise.resolve(DRAWN))
    round++
  }
  go()
  const again = setInterval(go, ROUND)
  return () => { clearInterval(again); stop(); studio.close() }
}
const comma = (value: number, digits: number): string => value.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/**
 * La scena di carico (docs/tecnica/negozio-3d.md, 10): il negozio pieno di CO-E7. «Misura tutto» lo fa andare con cinquanta clienti e scrive
 * quanto costa un fotogramma; lo preme anche `npm run world:limits`. Con `scene=400` c'è il negozio grande con la gente finta (`50`, `100`,
 * `200`, `400`, `worst`), che cammina già da sola. Nell'indirizzo si possono scrivere `quality` e la vista: `x`, `z`,
 * `distance`, `turn`; e `now`, il minuto di gioco a cui è arrivato il negozio pieno. Con `miniatures=yes` intanto si preparano le miniature, come appena entrati in una partita. P fa l'immagine di uno slot (PA-87) e dice di che tipo è, quanti byte pesa e in quanti millesimi è pronta.
 */
export function LoadTest() {
  const canvas = useRef<HTMLCanvasElement>(null), start = useRef<(() => void) | null>(null)
  const [says, setSays] = useState('carico…')
  const [picture, setPicture] = useState<Picture | null>(null)
  const [measures, setMeasures] = useState<Measures | null>(null)
  useEffect(() => {
    if (!canvas.current) return
    const memory = countCardMemory()
    const asked = new URLSearchParams(window.location.search), quality = asked.get('quality'), name = asked.get('scene') ?? 'full', scene: SceneName = Object.hasOwn(SCENES, name) ? (name as SceneName) : 'full'
    const gauge = new Gauge(canvas.current, (event) => {
      if (event.is === 'missing') setSays((before) => `${before} · manca ${event.model}`)
      if (event.is === 'broken') setSays(event.message)
    }, scene === 'full' ? {} : { models: borrowed() }), { world } = gauge
    world.settings({ quality: quality === 'high' || quality === 'low' ? quality : 'medium', language: 'it', calm: false })
    const at = (name: string, usual: number): number => Number(asked.get(name) ?? usual)
    const view = asked.has('x') ? { x: at('x', 60), z: at('z', 76), distance: at('distance', 28), turn: at('turn', 0), floor: 0 } : null
    const problem = (error: unknown): void => { setSays(String(error)); throw error }
    // la gente finta cammina già prima di misurare: ferma al primo istante, chi per le regole è nello stesso punto si vedrebbe uno dentro l'altro
    const alive = scene === 'full' ? null : crowded(scene)
    let step = 0, beat: ReturnType<typeof setInterval> | undefined
    const full = stillShop('full-plan')
    world.open(alive ? { step: 0, pace: 1, ...alive.snapshot() } : { ...full, now: asked.has('now') ? at('now', 0) * 1000 : full.now }, view).then(() => {
      setSays((before) => before.replace('carico…', 'pronto'))
      if (alive) beat = setInterval(() => { alive.advance(alive.now + STEP); world.frame({ step: ++step, pace: 1, ...alive.takeFrame() }) }, STEP)
    }).catch(problem)
    start.current = () => {
      clearInterval(beat)
      setMeasures(null)
      const shop = scene === 'full' ? fullShop() : crowded(scene)
      world.open({ step: 0, pace: 1, ...shop.snapshot() }, view).then(() => measure(gauge, shop, memory, setSays, scene !== 'full')).then((all) => { setMeasures(all); setSays('misurato') }).catch(problem)
    }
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
    const rest = asked.has('miniatures') ? keepDrawing() : null
    return () => {
      clearInterval(beat)
      rest?.()
      window.removeEventListener('keydown', key)
      world.close()
    }
  }, [])
  return (
    <>
      <canvas ref={canvas} style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <div style={{ position: 'fixed', left: 8, bottom: 8, display: 'flex', gap: 8, font: '12px system-ui' }}>
        <output style={{ background: '#ffffffcc', padding: '4px 8px', borderRadius: 6 }}>{says}</output>
        <button type="button" disabled={says !== 'pronto' && says !== 'misurato'} onClick={() => start.current?.()} style={{ background: '#ffffff', padding: '4px 8px', borderRadius: 6 }}>Misura tutto</button>
      </div>
      {measures && <Table measures={measures} />}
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

function Table({ measures }: { readonly measures: Measures }) {
  const { card, window: [width, height], people, script, rows } = measures
  return (
    <figure data-measures={JSON.stringify(measures)} style={{ position: 'fixed', left: 8, top: 8, margin: 0, padding: 8, background: '#ffffff', borderRadius: 6, font: '12px system-ui' }}>
      <table style={{ borderSpacing: '10px 2px' }}>
        <thead><tr>{['Qualità', 'Vista', 'ms', 'Al secondo', 'Il più lungo', 'Oltre 20 ms', 'Chiamate', 'Triangoli', 'Punti', 'Scheda'].map((title) => <th key={title} style={{ textAlign: 'left' }}>{title}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.quality} ${row.view}`}>
              <td>{row.quality}</td><td>{row.view}</td><td>{comma(row.ms, 2)}</td><td>{row.rhythm && comma(row.rhythm.fps, 0)}</td><td>{row.rhythm && `${comma(row.rhythm.longest, 0)} ms`}</td><td>{row.rhythm?.slow}</td><td>{row.calls}</td><td>{comma(row.triangles, 0)}</td><td>{row.width} × {row.height}</td><td>{comma(row.memory / MB, 0)} MB</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>{people} clienti · {width} × {height} · {card} · JavaScript {comma(script / MB, 0)} MB</figcaption>
    </figure>
  )
}
