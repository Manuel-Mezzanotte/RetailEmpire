'use client'

import { useEffect, useRef, useState } from 'react'
import { connectRules, processWire, type RulesNews } from '@/runtime/client'
import type { Command } from '@/shared/commands'
import type { WorldEvent } from '@/shared/world'
import { fakeRules } from '@/stand-in/rules'
import { createWorld } from '@/stand-in/world'
import { format, sayReason } from '@/text'

/** Il processo delle regole con dentro le partite pronte. */
const readyProcess = processWire(() => new Worker(new URL('../worker.ts', import.meta.url), { type: 'module', name: 'rules' }))

const DAY = 1_440_000

/** Una partita pronta sulla mappa piatta: il clic destro manda il proprietario, la barra spaziatrice ferma il tempo e lo fa ripartire. */
export function ReadyShop({ name, standIn }: { readonly name: string; readonly standIn: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [line, setLine] = useState('')
  const [says, setSays] = useState('')

  useEffect(() => {
    if (!canvas.current) return
    let closed = false, paused = true
    const problem = (error: unknown): void => {
      // la pagina è stata chiusa mentre aspettava una risposta: non interessa più a nessuno
      if (closed) return
      setSays(String(error))
      report(error)
    }
    const send = (command: Command): void => {
      rules.send(command).then((reply) => {
        setSays(reply.ok ? '' : reply.why.code === 'impossible' ? 'impossible' : sayReason(reply.why, 'it'))
      }).catch(problem)
    }
    const show = (now: number, still: boolean): void => {
      paused = still
      setLine(`giorno ${Math.floor(now / DAY) + 1}, ${format.it.hour(now)}${still ? ' · fermo' : ''}`)
    }

    const rules = connectRules((news: RulesNews) => {
      switch (news.kind) {
        case 'frame':
          show(news.frame.now, news.frame.paused)
          return world.frame(news.frame)
        case 'snapshot':
          show(news.snapshot.now, news.snapshot.paused)
          world.open(news.snapshot, null).catch(problem)
          return
        case 'stopped':
          return setSays(`le regole si sono fermate (${news.code}): ${news.message}`)
        case 'skipping':
          return show(news.now, false)
        case 'checkFailed':
          return setSays(`un conto non torna: ${news.code}, giorno ${news.day}`)
      }
    }, standIn ? fakeRules : readyProcess)

    const world = createWorld(canvas.current, (event: WorldEvent) => {
      switch (event.is) {
        case 'spare': return rules.spare(event.segments)
        case 'resync': return rules.resync()
        case 'walkTo': return send({ do: 'owner.go', to: event.cell })
        case 'broken': return problem(event.message)
      }
    })

    async function open(): Promise<void> {
      const opened = await rules.open({ ready: name })
      if (opened.kind === 'cannotOpen') throw new Error(`la partita non si apre: ${opened.why}`)
      show(opened.snapshot.now, opened.snapshot.paused)
      await world.open(opened.snapshot, opened.page?.camera ?? null)
      // le regole finte servono a guardare un negozio che va da solo: partono subito
      if (standIn) await rules.send({ do: 'time.pause', on: false })
    }
    open().catch(problem)

    const key = (event: KeyboardEvent): void => {
      if (event.code !== 'Space' || event.repeat) return
      event.preventDefault()
      send({ do: 'time.pause', on: !paused })
    }
    window.addEventListener('keydown', key)
    return () => {
      closed = true
      window.removeEventListener('keydown', key)
      world.close()
      rules.close()
    }
  }, [name, standIn])

  return (
    <main className="h-full">
      <canvas ref={canvas} className="block h-full w-full" />
      {/* in alto a sinistra la mappa piatta scrive già le sue righe */}
      <div className="pointer-events-none fixed inset-x-0 bottom-2 flex flex-col items-center gap-1 text-sm text-black">
        <p className="rounded bg-white/90 px-2 py-1 empty:hidden" data-testid="says">{says}</p>
        <p className="rounded bg-white/90 px-2 py-1 empty:hidden" data-testid="line">{line}</p>
      </div>
    </main>
  )
}

/** Dove arrivano gli errori di questa pagina (docs/TECNICA.md, 8). */
function report(error: unknown): void { console.error(error) }
