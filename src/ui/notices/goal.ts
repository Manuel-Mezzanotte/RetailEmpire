// Dove porta un avviso (SC-127): alla scheda di una cosa del negozio, o a una pagina del tablet già nel punto giusto. E niente di più: a
// sistemare ci pensa chi gioca.
import type { Notice } from '@/shared/notices'
import type { Goal } from '../game/controls'

/** `null`: da nessuna parte. La cosa non c'è più, o la sua pagina arriva più avanti. */
export function goalOf({ furniture, page }: Notice['goTo']): Goal | null {
  if (furniture !== undefined) return { to: 'card', of: furniture }
  switch (page?.page) {
    case 'dock': return { to: 'card', of: 'dock' }
    case 'stockroom': return { to: 'products', at: { page: 'stockroom' } }
    case 'product': return { to: 'products', at: { page: { of: String(page.of) } } }
    case 'prices': return { to: 'products', at: { page: 'prices', price: page.of === undefined ? null : String(page.of) } }
    case 'build': return { to: 'build', at: { category: 'all', search: '', first: 0, of: null } }
    // senza un giorno è il conto di oggi
    case 'account': return { to: 'finance', at: { page: 'account', day: page.of === undefined ? null : Number(page.of) } }
    case 'settings': return { to: 'settings' }
    default: return null
  }
}
