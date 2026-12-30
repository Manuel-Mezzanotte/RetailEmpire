// Dove porta un avviso (SC-127), o una riga del manuale (SC-158): alla scheda di una cosa del negozio, o a una pagina già nel punto giusto. E
// niente di più: a sistemare ci pensa chi gioca.
import type { Notice } from '@/shared/notices'
import type { Goal } from '../game/controls'
import { BUILD_CATEGORIES, SETTINGS_PAGES } from '../memory'

/** `null`: da nessuna parte. La cosa non c'è più, o la sua pagina arriva più avanti. */
export function goalOf({ furniture, page }: Notice['goTo']): Goal | null {
  if (furniture !== undefined) return { to: 'card', of: furniture }
  switch (page?.page) {
    case 'dock': case 'truck': case 'owner': case 'sign': return { to: 'card', of: page.page }
    // `show`: un reparto, o `supplies`, i materiali
    case 'order': return { to: 'products', at: { page: 'order', group: page.show ?? null, search: '', first: 0 } }
    case 'orders': return { to: 'products', at: { page: 'sent' } }
    case 'stockroom': return { to: 'products', at: { page: 'stockroom' } }
    case 'product': return { to: 'products', at: { page: { of: String(page.of) } } }
    case 'prices': return { to: 'products', at: { page: 'prices', price: page.of === undefined ? null : String(page.of) } }
    // `show`: una categoria
    case 'build': return { to: 'build', at: { category: BUILD_CATEGORIES.find((one) => one === page.show) ?? 'all', search: '', first: 0, of: null } }
    // senza un giorno è il conto di oggi
    case 'account': return { to: 'finance', at: { page: 'account', day: page.of === undefined ? null : Number(page.of) } }
    case 'ledger': return { to: 'finance', at: { page: 'ledger', show: page.show ?? null } }
    case 'opening': return { to: 'opening' }
    // `show`: una sua pagina; se no è «Partita»
    case 'settings': {
      const shown = SETTINGS_PAGES.find((one) => one === page.show)
      return shown ? { to: 'settings', page: shown } : { to: 'settings' }
    }
    default: return null
  }
}
