// La visita vera ha gli stessi campi di quella finta, tranne quelli che le regole non contano ancora (not-filled.ts).
import assert from 'node:assert/strict'
import test from 'node:test'
import { openReady } from '@/ready'
import { readPage, snapshot } from '@/rules'
import type { CustomerPage, Visit } from '@/shared/pages/customer'
import { PAGES } from '@/stand-in/rules'
import { known, filled, NOT_FILLED, NOT_IN_VISIT } from './not-filled'

const counted = (visit: Visit): string[] => Object.keys(visit).filter((field) => !NOT_IN_VISIT.includes(field)).sort()
/** Una voce della lista: «in più» ce l'ha solo un acquisto d'impulso, e quanti ne ha presi solo chi ne voleva di più. */
const inList = ({ list: [first] }: Visit): string[] => Object.keys(first).filter((field) => field !== 'extra' && field !== 'took').sort()

test('la visita vera ha i campi di quella finta; ciò che non si conta ancora è vuoto, e si toglie dall’elenco quando si riempie', () => {
  const state = openReady('neighbourhood')
  const visits = snapshot(state).people.flatMap(({ person: { id } }) => (readPage(state, { page: 'customer', of: id }) as CustomerPage | null)?.visit ?? []), fake = PAGES.customer.full.visit!
  assert.ok(visits.length > 8)
  for (const visit of visits) {
    assert.deepEqual([counted(visit), inList(visit)], [counted(fake), inList(fake)])
    assert.deepEqual([visit.satisfaction, visit.patience], [null, null], 'ormai c’è: va tolto da tests/shared/not-filled.ts')
  }
})

test('l’elenco dei campi non ancora riempiti: ogni campo c’è nella pagina finta, e si vede appena una pagina vera ce l’ha', () => {
  const pages = PAGES as Readonly<Record<string, { readonly full: unknown; readonly empty: unknown }>>
  for (const [aspect, fields] of Object.entries(NOT_FILLED)) {
    assert.deepEqual(filled(aspect, pages[aspect].full), fields, aspect)
    assert.deepEqual(filled(aspect, known(pages)[aspect].full), [], aspect)
  }
  assert.deepEqual(known(pages).build, pages.build, 'le altre restano come sono')
})
