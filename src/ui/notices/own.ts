// Gli avvisi che aggiunge la pagina e non le regole (docs/tecnica/formati.md, 7), come la partita che non si salva. Le regole non li
// conoscono: che sono letti si ricorda qui, e finché durano contano nella campana come gli altri. Senza saperlo si perderebbe tutto.
import type { Time } from '@/shared/basics'
import type { Notice, NoticeLevel } from '@/shared/notices'
import type { Bell } from '@/shared/pages/bar'

/** Di ognuno, quale volta si è letta: se finisce e ricomincia gli cambia l'ora, ed è di nuovo da leggere. */
export type ReadHere = Readonly<Record<number, Time>>

const WORST: readonly NoticeLevel[] = ['urgent', 'warning', 'info']

export const readHere = (own: readonly Notice[], read: ReadHere): readonly Notice[] => own.map((notice) => (read[notice.id] === notice.since ? { ...notice, read: true } : notice))

export const withOwn = (bell: Bell, own: readonly Notice[]): Bell => ({
  ...bell,
  unread: bell.unread + own.filter(({ read }) => !read).length,
  worst: WORST.find((level) => level === bell.worst || own.some((notice) => notice.level === level)) ?? null,
})
