// La porta dei testi, in italiano e in inglese (docs/TECNICA.md, 6). Chi aggiunge una frase scrive nel suo file di it/ e di en/: qui non
// si tocca niente. Si leggono così: `bars[language].buttons.openNow`, `format[language].money(cents)`, `sayReason(reason, language)`.
import type { CatalogId } from '../shared/basics'
import { bars as barsEn } from './en/bars'
import { bell as bellEn } from './en/bell'
import { cards as cardsEn } from './en/cards'
import { entry as entryEn } from './en/entry'
import { finance as financeEn } from './en/finance'
import { furniture as furnitureEn } from './en/furniture'
import { manual as manualEn, manualPage as manualPageEn } from './en/manual'
import { parts as partsEn } from './en/parts'
import { saves as savesEn } from './en/saves'
import { tablet as tabletEn } from './en/tablet'
import { visit as visitEn } from './en/visit'
import type { Language } from './format'
import { bars as barsIt } from './it/bars'
import { bell as bellIt } from './it/bell'
import { cards as cardsIt } from './it/cards'
import { entry as entryIt } from './it/entry'
import { finance as financeIt } from './it/finance'
import { furniture as furnitureIt } from './it/furniture'
import { manual as manualIt, manualPage as manualPageIt } from './it/manual'
import { parts as partsIt } from './it/parts'
import { saves as savesIt } from './it/saves'
import { tablet as tabletIt } from './it/tablet'
import { visit as visitIt } from './it/visit'
import type { ManualEntry } from './sentences'

export { format, plural, type Format, type Language } from './format'
export { furnitureName } from './names'
export { sayNotice } from './notices'
export { sayReason, type SpokenReason } from './reasons'
export { sayCard } from './saying'
export { sayArticle, sayDoing, sayThought, sayVisitor, type DoingLines } from './visit'
export { endingOf } from './it/endings'
export type { ManualEntry, NoticeLines } from './sentences'

export const entry = { it: entryIt, en: entryEn }
export const saves = { it: savesIt, en: savesEn }
export const bars = { it: barsIt, en: barsEn }
/** La finestrella degli avvisi e la riga che le passa accanto; le frasi degli avvisi le dà `sayNotice`. */
export const bell = { it: bellIt, en: bellEn }
export const tablet = { it: tabletIt, en: tabletEn }
export const finance = { it: financeIt, en: financeEn }
export const cards = { it: cardsIt, en: cardsEn }
/** La visita di un cliente; le frasi intere le danno `sayVisitor`, `sayDoing`, `sayArticle` e `sayThought`. */
export const visit = { it: visitIt, en: visitEn }
/** Ciò che i pezzi comuni dell'interfaccia dicono da soli. */
export const parts = { it: partsIt, en: partsEn }
/** Le lingue del gioco, ognuna con il suo nome scritto a modo suo. */
export const LANGUAGES: readonly { readonly language: Language; readonly name: string }[] = [{ language: 'it', name: 'Italiano' }, { language: 'en', name: 'English' }]
/** A che cosa serve ogni arredo, dal suo id. */
export const furniture: Readonly<Record<Language, Readonly<Record<CatalogId, string>>>> = { it: furnitureIt, en: furnitureEn }
export const manual: Readonly<Record<Language, readonly ManualEntry[]>> = { it: manualIt, en: manualEn }
/** Ciò che si legge intorno alle voci del manuale. */
export const manualPage = { it: manualPageIt, en: manualPageEn }
