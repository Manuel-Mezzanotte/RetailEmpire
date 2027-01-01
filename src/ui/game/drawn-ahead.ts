'use client'

// Le miniature preparate prima che servano. La prima volta che si apre una finestra ce ne sono anche trenta insieme, e disegnarle allora vuol
// dire riquadri vuoti. Qui si fanno appena si è entrati nel negozio, una alla volta e con un respiro fra l'una e l'altra; ciò che nel frattempo
// qualcuno guarda passa davanti.
import { useEffect } from 'react'
import type { PageBase, PageRequest } from '@/shared/pages'
import type { BuildPage } from '@/shared/pages/build'
import type { OrderPage } from '@/shared/pages/order'
import type { Portrait } from '@/shared/world'
import type { Language } from '@/text'
import { useLanguage } from '../language'
import { report } from '../report'
import { cutOut } from './cut-out'
import type { OpenShop } from './open-shop'

/**
 * Quanto si aspetta fra una miniatura e l'altra, in millesimi: in mezzo ci stanno tre fotogrammi del negozio. *Perché non si aspetta prima della
 * prima:* è lei che accende la seconda scheda di disegno, e costa un fotogramma lungo. Appena entrati il gioco è in pausa (PA-48), e non si vede.
 */
const REST = 60

const pause = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time) })
/** Il primo momento in cui il browser non ha altro da fare. Safari non sa dirlo: lì basta la pausa. */
const idle = (): Promise<void> => ('requestIdleCallback' in window ? new Promise((done) => { requestIdleCallback(() => done(), { timeout: 1000 }) }) : Promise.resolve())

/** Una pagina delle regole, letta una volta sola. */
function read<Page extends PageBase>({ rules }: Pick<OpenShop, 'rules'>, request: PageRequest): Promise<Page | null> {
  return new Promise((done) => {
    const watched = rules.watch<Page>(request, (page) => {
      done(page)
      // la risposta può arrivare prima che `watched` ci sia
      queueMicrotask(() => watched.stop())
    })
  })
}

/** Le prepara, in quest'ordine: i prodotti e gli arredi che si possono avere adesso, i pezzi di muro, i colli. Restituisce ciò che smette. */
export function drawAhead(studio: OpenShop['studio'], { main, second }: OpenShop['company'], language: Language, list: () => Promise<readonly Portrait[]>): () => void {
  const over = new AbortController(), { signal } = over
  const work = async (): Promise<void> => {
    for (const what of await list()) {
      await idle()
      if (signal.aborted) return
      await studio.draw(what, { language, main, second, ahead: true, signal }).then(cutOut)
      await pause(REST)
    }
  }
  // se una non viene non è un guasto da mostrare: chi la vorrà la chiederà di nuovo, e intanto vedrà la sua icona
  work().catch((error: unknown) => { if (!signal.aborted) report(error) })
  return () => over.abort()
}

/** Ciò che chi gioca può avere adesso: lo dicono «Ordina» e «Costruisci», le stesse pagine che poi le mostrano. */
async function withinReach(shop: Pick<OpenShop, 'rules'>): Promise<Portrait[]> {
  const [order, build] = await Promise.all([read<OrderPage>(shop, { page: 'order' }), read<BuildPage>(shop, { page: 'build' })])
  // una pagina che non è arrivata, o è arrivata rotta, qui conta come vuota: lo dirà la finestra che la mostra
  const goods = (order?.items ?? []).map(({ product }) => product), furniture = (build?.items ?? []).map(({ model }) => model), walls = (build?.walls ?? []).map(({ piece }) => piece)
  return [...[...goods, ...furniture, ...walls].map((model) => ({ model })), ...goods.map((crate) => ({ crate }))]
}

/** Con un livello nuovo arrivano prodotti e arredi nuovi: si preparano anche loro. Quelle già pronte non si rifanno. */
export function useDrawnAhead({ rules, studio, company }: OpenShop, level: number | undefined): void {
  const language = useLanguage()
  useEffect(() => (level === undefined ? undefined : drawAhead(studio, company, language, () => withinReach({ rules }))), [rules, studio, company, language, level])
}
