// La scheda dell'insegna (SC-64): il nome e il simbolo si leggono, i due colori si cambiano.
import type { SignPage } from '../../shared/pages/sign'
import type { State } from '../state'

export function sign({ now, shop: { name, symbol, main, second } }: State): SignPage { return { page: 'sign', at: now, name, symbol, main, second } }
