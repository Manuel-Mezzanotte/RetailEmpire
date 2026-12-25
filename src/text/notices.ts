// Le due righe di un avviso, nella lingua di chi gioca (SC-131).
import type { CatalogId } from '../shared/basics'
import type { Notice, NoticeData } from '../shared/notices'
import { notices as english } from './en/notices'
import type { Language } from './format'
import { notices as italian } from './it/notices'
import type { NoticeLines, NoticeTexts } from './sentences'

/** I dati di un avviso come li riceve la sua frase: quelli di `data`, e il prodotto finito, che in un avviso sta in `about` (formati.md, 7). */
export type Facts = Omit<NoticeData, 'product.missing'> & {
  readonly 'product.missing': NoticeData['product.missing'] & { readonly product: CatalogId }
}

const TEXTS: Readonly<Record<Language, NoticeTexts>> = { it: italian, en: english }

export function sayNotice(notice: Pick<Notice, 'code' | 'about' | 'data'>, language: Language): NoticeLines {
  // in un `Notice` il tipo di `data` non segue il codice: qui ci si fida di chi l'ha scritto, cioè le regole o la pagina
  const text = TEXTS[language][notice.code] as NoticeLines | ((facts: object) => NoticeLines)
  if (typeof text !== 'function') return text
  return text(notice.code === 'product.missing' ? { ...notice.data, product: notice.about } : notice.data)
}
