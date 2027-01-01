// La finestrella degli avvisi (SC-124).
import type { PageRequest } from '../../shared/pages'
import type { NoticesPage } from '../../shared/pages/notices'
import { noticesOf } from '../notices/shown'
import type { State } from '../state'

export const notices = (state: State, { show }: PageRequest): NoticesPage => ({ page: 'notices', at: state.now, notices: noticesOf(state, show === 'week') })
