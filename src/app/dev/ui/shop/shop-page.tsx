'use client'

import { useState, type ComponentProps } from 'react'
import { processWire, type GameToOpen } from '@/runtime/client'
import type { Notice } from '@/shared/notices'
import type { Sounds } from '@/shared/sounds'
import { createFakeRules, type Show } from '@/stand-in/rules'
import { createStudio, createWorld } from '@/stand-in/world'
import { Button, GameScreen, InBrowser, LanguageSwitch, type GameStatus } from '@/ui'

/** Il processo delle regole con dentro le partite pronte. */
const readyProcess = processWire(() => new Worker(new URL('../../ready/worker.ts', import.meta.url), { type: 'module', name: 'rules' }))

const GAMES: Readonly<Record<string, GameToOpen>> = {
  new: { start: { shop: 'Via Roma', symbol: 2, main: 24, second: 25, avatar: 1, difficulty: 'normal', seed: 7, game: 'dev-ui' } },
  broken: { saved: new Uint8Array([1, 2, 3]) },
  missing: { ready: 'non-c-e' },
}
/** Ogni altro nome è quello di una partita pronta. */
const gameNamed = (which: string | null): GameToOpen => (which === null ? { ready: 'first-day' } : GAMES[which] ?? { ready: which })

const say = (status: GameStatus | null): string => {
  switch (status?.is) {
    case undefined: return 'chiusa'
    case 'loading': return `${status.doing === 'download' ? 'scarico' : 'preparo'} ${status.done}`
    case 'open': return 'aperta'
    case 'cannotOpen': return `non si apre: ${status.why}`
    case 'stopped': return `si è fermata: ${status.message}`
  }
}

/** L'avviso che aggiunge chi salva la partita, quando non ci riesce (PA-104). */
const FAILING: readonly Notice[] = [{ id: -1, code: 'save.failing', level: 'urgent', about: null, data: {}, since: 0, until: null, read: false, goTo: { page: { page: 'settings' } } }]

/** Le parole di `Sounds`, scritte una dopo l'altra: `hush half`, `play levelUp`. */
const write = (what: string) => (...given: readonly unknown[]): void => { (Object.assign(window, { sounds: 'sounds' in window ? window.sounds : [] }).sounds as string[]).push([what, ...given].join(' ')) }
const WRITTEN: Sounds = { wake: write('wake'), play: write('play'), ears: write('ears'), volumes: write('volumes'), sample: write('sample'), hush: write('hush') }

/** Il negozio 3D in qualità Alta: nel gioco non si sceglie ancora, ma una fotografia la vuole. */
async function highWorld(): Promise<Drawn> {
  const real = await import('@/world')
  return {
    createStudio: real.createStudio,
    createWorld: (canvas, tell) => {
      const world = real.createWorld(canvas, tell), settings = world.settings.bind(world)
      return Object.assign(world, { settings: (now: Parameters<typeof settings>[0]) => settings({ ...now, quality: 'high' }) })
    },
  }
}

type Drawn = Pick<ComponentProps<typeof GameScreen>, 'createWorld' | 'createStudio'>
/** `flat` è la mappa piatta, `real` il negozio vero, che il gioco scarica da sé. */
interface ShopPageProps { readonly realRules: boolean; readonly world: 'flat' | 'real' | 'high'; readonly which: string | null; readonly show: Show | null; readonly settings: boolean; readonly failing: boolean; readonly beginning: Parameters<typeof createFakeRules>[0]; readonly refuse: boolean; readonly written: boolean }

/** Si disegna solo nel browser: così il pulsante compare quando risponde già, e un clic dato subito non si perde. */
export const ShopPage = (props: ShopPageProps) => <InBrowser><Shop {...props} /></InBrowser>

function Shop({ realRules, world, which, show, settings, failing, beginning, refuse, written }: ShopPageProps) {
  const [status, setStatus] = useState<GameStatus | null>(null), [on, setOn] = useState(false), [left, setLeft] = useState(false), [game] = useState(() => gameNamed(which))
  const [drawn, setDrawn] = useState<Drawn>(world === 'flat' ? { createWorld, createStudio } : {})
  const [fake] = useState(() => {
    const rules = createFakeRules(beginning)
    rules.show(show)
    if (refuse) rules.refuse({ code: 'money.short', missing: 1_200 })
    return rules
  })
  return (
    <main className="h-full">
      {on && <GameScreen game={game} onStatus={setStatus} gamePage={(settings || failing) && <p className="p-6">Qui sta la pagina «Partita».</p>} accountPage={(settings || failing) && <p className="p-6">Qui sta la pagina «Account».</p>} notices={failing ? FAILING : undefined} {...drawn} openWire={realRules ? readyProcess : fake.openWire} sounds={written ? WRITTEN : undefined} />}
      {/* a negozio aperto si ritira nel bordo sinistro, e torna passandoci sopra: se no coprirebbe il tablet. Appena aperto il mouse è ancora lì: prima se ne deve andare */}
      <div onPointerLeave={() => setLeft(true)} className={`fixed top-1/2 left-0 flex -translate-y-1/2 items-center gap-3 rounded-r-xl bg-card p-2 pr-4 shadow-lg ${on ? `-translate-x-[calc(100%-0.75rem)] focus-within:translate-x-0 ${left ? 'hover:translate-x-0' : ''}` : ''}`}>
        <Button
          onClick={() => {
            const go = (): void => {
              setOn(!on)
              setLeft(false)
              setStatus(null)
            }
            if (world !== 'high') return go()
            highWorld().then((real) => { setDrawn(real); go() }).catch(report)
          }}
        >
          {on ? 'Chiudi il negozio' : 'Apri il negozio'}
        </Button>
        {refuse && <Button tone="quiet" onClick={() => fake.refuse(null)}>Accetta</Button>}
        <LanguageSwitch />
        <output className="min-w-40 text-sm text-muted-foreground" data-testid="status">{say(status)}</output>
      </div>
    </main>
  )
}

function report(error: unknown): void { console.error(error) }
