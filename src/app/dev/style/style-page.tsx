'use client'

import { useEffect, useRef, useState } from 'react'
import type { StyleStop } from '@/world'
import { createStyleStop, siteModels, styleSide } from '@/world'

/** Lo stile scelto da Manuel: arredi e colori della A, persone della B. */
const STYLES = ['a'] as const

export function StylePage() {
  const canvas = useRef<HTMLCanvasElement>(null), stop = useRef<StyleStop | null>(null)
  const [says, setSays] = useState('carico…')

  useEffect(() => {
    if (!canvas.current) return
    const asked = new URLSearchParams(location.search), here = canvas.current, quality = asked.get('quality')
    let closed = false, timer = 0
    const open = async (): Promise<void> => {
      const sides = await Promise.all(STYLES.map(styleSide)), real = siteModels()
      if (closed) return
      // finché il file delle persone vere non arriva in questo ramo, valgono quelle della strada B
      const people = { ...real, people: async () => (await real.people()) ?? (await styleSide('b')).models.people() }
      const made = await createStyleStop(here, sides, people, quality === 'low' || quality === 'medium' ? quality : 'high', asked.get('language') === 'en' ? 'en' : 'it')
      if (closed) { made.close(); return }
      stop.current = made
      const at = (name: string): number | undefined => (asked.has(name) ? Number(asked.get(name)) : undefined)
      const view = Object.fromEntries((['x', 'z', 'distance', 'turn'] as const).flatMap((name) => { const value = at(name); return value === undefined ? [] : [[name, value]] }))
      if (Object.keys(view).length) made.view(view)
      const held = at('at')
      if (held !== undefined) made.hold(held)
      setSays('pronto')
      if (asked.has('speed')) timer = window.setInterval(() => setSays(`pronto · ${made.speed.frames.toFixed(0)} fotogrammi al secondo · ${made.speed.calls} chiamate · ${made.speed.triangles} triangoli`), 500)
    }
    open().catch((error: unknown) => { setSays(String(error)); throw error })
    return () => {
      closed = true
      window.clearInterval(timer)
      stop.current?.close()
      stop.current = null
    }
  }, [])

  return (
    <main style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#cfd8dc' }}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block' }} />
      <output style={{ position: 'absolute', right: 12, bottom: 10, padding: '2px 8px', borderRadius: 6, background: 'rgb(255 255 255 / .8)', font: '12px Archivo, system-ui', color: '#103536', display: says === 'pronto' ? 'none' : undefined }}>{says}</output>
    </main>
  )
}
