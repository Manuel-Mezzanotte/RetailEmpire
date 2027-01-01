// Una pagina collegata alle regole finte, per le prove.
import type { TestContext } from 'node:test'
import { createClient, type RulesNews } from '@/runtime/client'
import type { NewGame } from '@/shared/envelopes'
import type { Frame } from '@/shared/frame'
import { createFakeRules } from '@/stand-in/rules'

export const GAME: NewGame = { shop: 'Prova', symbol: 3, main: 25, second: 28, avatar: 1, difficulty: 'normal', seed: 7, game: 'prova' }

/** L'orologio va avanti solo quando lo dice la prova. */
export async function connect(t: TestContext, rules = createFakeRules()) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] })
  const news: RulesNews[] = [], client = createClient((message) => news.push(message), rules.openWire)
  t.after(() => client.close())
  const wait = async (milliseconds: number): Promise<void> => {
    for (let left = milliseconds; left > 0; left -= 10) t.mock.timers.tick(Math.min(10, left))
    await Promise.resolve()
  }
  /** Fa una domanda, e manda avanti l'orologio finché non arriva la risposta. */
  const ask = async <Answer>(question: Promise<Answer>, milliseconds = 130): Promise<Answer> => { await wait(milliseconds); return question }
  const frames = (): Frame[] => news.flatMap((message) => (message.kind === 'frame' ? [message.frame] : []))
  return { rules, client, news, frames, wait, ask }
}
