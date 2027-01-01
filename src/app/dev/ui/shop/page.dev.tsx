import type { Metadata } from 'next'
import { connection } from 'next/server'
import type { Show } from '@/stand-in/rules'
import { ShopPage } from './shop-page'

export const metadata: Metadata = { title: 'La schermata del negozio' }

const SHOWS: readonly Show[] = ['full', 'empty', 'later', 'broken']
const WORLDS = ['real', 'high'] as const
interface Address { readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>> }

/**
 * `/dev/ui/shop`: la schermata del negozio, da aprire e chiudere. Di suo ha la mappa piatta e le regole finte; con `?rules=real` ci sono le
 * regole vere e il primo giorno, con `?world=real` il negozio 3D, e con
 * `?world=high` lo stesso in qualità Alta, per fotografarlo (`npm run entry:photo`). Con le regole vere `?game=new` apre una partita nuova, `broken` un
 * salvataggio rovinato, `missing` una partita che non c'è, e ogni altro nome la partita pronta che si chiama così: `?game=first-furniture`.
 * Con le regole finte, `?show=full` riempie ogni pagina con il suo esempio pieno, `empty` con quello vuoto; con `later` in «Costruisci» c'è
 * tutto il catalogo, e con `broken` ogni pagina arriva rotta. Con `?settings=yes` c'è l'ingranaggio, che apre una pagina finta, e con
 * `?failing=yes` anche l'avviso che la partita non si salva; con `?bags=5` nella prima cassa finta restano cinque buste, e si vede che cosa
 * succede quando finiscono, e con `?xp=1998` manca uno scontrino al livello dopo; con `?tasks=4` il proprietario ha già quattro lavori in lista; con `?refuse=yes` le regole finte dicono di no a ogni comando, finché non si preme «Accetta»;
 * con `?sounds=written` i suoni non si sentono: ciò che la pagina chiede resta scritto in `window.sounds`, per le prove.
 */
export default async function Page({ searchParams }: Address) {
  await connection()
  const { rules, world, game, show, settings, failing, bags, xp, tasks, refuse, sounds } = await searchParams
  return <ShopPage realRules={rules === 'real'} world={WORLDS.find((one) => one === world) ?? 'flat'} which={typeof game === 'string' ? game : null} show={SHOWS.find((one) => one === show) ?? null} settings={settings === 'yes'} failing={failing === 'yes'} beginning={{ ...(bags === undefined ? {} : { bags: Number(bags) }), ...(xp === undefined ? {} : { xp: Number(xp) }), ...(tasks === undefined ? {} : { tasks: Number(tasks) }) }} refuse={refuse === 'yes'} written={sounds === 'written'} />
}
