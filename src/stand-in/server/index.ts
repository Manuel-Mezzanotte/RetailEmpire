// Il server finto: tre slot in memoria, che a richiesta rispondono in ritardo, si perdono o dicono di no (docs/TECNICA.md, 11).
export { createFakeServer, type FakeServer, type Trouble } from './fetch'
export { createOtherComputer, VIA_ROMA, type OtherComputer, type OtherCopy } from './other-computer'
export type { SiteMemory } from './site'
