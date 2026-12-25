// Il server finto: tre slot in memoria, che a richiesta rispondono in ritardo, si perdono o dicono di no (docs/TECNICA.md, 11).
//
//   const server = createFakeServer(), other = createOtherComputer(server.site)
//   other.saves(2, { name: 'Prima del nuovo piano' })                        lo slot 2 è già pieno
//   server.trouble({ on: 'PUT /api/saves/1', lost: 'answer', times: 1 })     il prossimo salvataggio arriva, la conferma no
//   server.fetch('/api/saves', { headers: { 'x-player': 'marta' } })         si usa come la `fetch` del browser
export { createFakeServer, type FakeServer, type Trouble } from './fetch'
export { createOtherComputer, VIA_ROMA, type OtherComputer, type OtherCopy } from './other-computer'
export type { SiteMemory } from './site'
