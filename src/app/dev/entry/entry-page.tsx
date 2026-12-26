'use client'

import type { ComponentProps } from 'react'
import type { World } from '@/shared/world'
import { createStudio, createWorld } from '@/stand-in/world'
import { EntryScreen } from '@/ui'

interface EntryPageProps extends Pick<ComponentProps<typeof EntryScreen>, 'player'> {
  readonly slow: boolean
}

export function EntryPage({ player, slow }: EntryPageProps) {
  return <EntryScreen player={player} createWorld={slow ? createSlowWorld : createWorld} createStudio={createStudio} />
}

/** La mappa piatta, ma il caricamento fa tutti i suoi passi, con il tempo di guardarli. */
function createSlowWorld(...[canvas, tell]: Parameters<typeof createWorld>): World {
  // i passi li racconta questa pagina: quelli veri, dopo, riporterebbero la barra all'inizio
  const world = createWorld(canvas, (event) => { if (event.is !== 'loading') tell(event) }), open = world.open.bind(world)
  return Object.assign(world, {
    async open(...shop: Parameters<World['open']>): Promise<void> {
      for (const doing of ['download', 'prepare'] as const) {
        for (let done = 0; done <= 1_000; done += 200) {
          tell({ is: 'loading', doing, done })
          await new Promise((next) => setTimeout(next, 250))
        }
      }
      await open(...shop)
    },
  })
}
