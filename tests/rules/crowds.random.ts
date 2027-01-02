// Botteghe a caso con i clienti veri e un giocatore che ci mette le mani: a ogni istante un osservatore rifà i conti dei capitoli 3, 4 e 5. Da
// lanciare con `npm run test:random`; per farne altre, `FIRST_GAME=100 LAST_GAME=200 HOURS=48`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Crowd } from './crowds'

const FIRST = Number(process.env['FIRST_GAME'] ?? 0), LAST = Number(process.env['LAST_GAME'] ?? 12), HOURS = Number(process.env['HOURS'] ?? 20)
/** Che cosa bisogna aver visto, tutte insieme: se no le prove non hanno guardato niente. */
const SEEN = [
  'apre', 'chiude', 'riapre a metà', 'mezzanotte aperto', 'arriva', 'arriva, rimandato', 'resta a casa: niente gli serve', 'sceglie un ripiano', 'prende', 'manca, davanti', 'manca, senza ripiano',
  'ne fa a meno', 'ne prende più d’uno', 'ne voleva di più, e non bastano', 'prendono insieme', 'sceglie fra più casse', 'scontrino', 'esce: mancava', 'mandato via', 'spostato da un arredo', 'salvata e riaperta', 'lascia una cassa chiusa',
  'prende un simile', 'prende d’impulso', 'lascia tutto', 'guarda in giro', 'non trova niente',
]

test('CL-02, CL-05, CL-08, CL-13, CL-14, CL-15, CL-16, CL-17, CL-18, CL-38, CL-39, CL-40, CL-43, CL-44, CL-45, CL-47, CL-48, CL-49, CL-51, CL-52, CL-53, CL-56, CL-57, CL-58, CL-59, CL-60, CL-61, CL-62, CL-64, CL-78, CL-86, CL-90, CL-92, CL-97, CL-132, CL-134, CL-138, CL-139, CL-140, CL-143, CL-144, CL-146, CL-149, CL-159, CL-160, CL-161, PA-32, PA-33, PA-34, PA-60, PA-61, PA-62, PA-64, PA-66, PA-67, PA-68, PA-69, PA-70, PA-75, PA-116, PA-124, PA-127, CO-51, CO-124, AS-82, SO-06, SO-08, SO-17, SV-01, SV-05 e SV-08: in una bottega piena, qualunque cosa faccia il giocatore, ogni cliente fa ciò che dicono i capitoli, e i soldi, gli XP e il conto del giorno tornano al centesimo', (context) => {
  const seen = new Map<string, number>(), tried = new Map<string, number>(), add = (to: Map<string, number>, from: ReadonlyMap<string, number>): void => from.forEach((many, what) => to.set(what, (to.get(what) ?? 0) + many))
  for (let seed = FIRST; seed < LAST; seed++) {
    const crowd = new Crowd(seed)
    crowd.play(HOURS, 30)
    add(seen, crowd.watcher.seen)
    add(tried, crowd.tried)
  }
  context.diagnostic([...seen].map(([what, many]) => `${what} ${many}`).join(', '))
  context.diagnostic([...tried].sort().map(([what, many]) => `${what} ${many}`).join(', '))
  if (LAST - FIRST >= 12) for (const what of SEEN) assert.ok((seen.get(what) ?? 0) > 0, `non si è mai visto: ${what}`)
})
