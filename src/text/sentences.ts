// Com'è fatto un file di testi (docs/TECNICA.md, 6). Lo scrive l'italiano; l'inglese ha per tipo l'italiano, quindi se gli manca
// una voce, o ne ha una in più, il gioco non si costruisce.
import type { PageRequest } from '../shared/pages'
import type { NoticeCode } from '../shared/notices'
import type { SayingCode, Sayings } from '../shared/pages/saying'
import type { ReasonCode, Reasons } from '../shared/reasons'
import type { Facts } from './notices'

/** Una frase senza dati è una scritta. Con dei dati è una funzione che li riceve tutti insieme. */
export type Sentence<Data> = [keyof Data] extends [never] ? string : (data: Data) => string

/** Una frase per ogni motivo, tranne `impossible`, che non ne ha una (formati.md, 3). */
export type ReasonTexts = { readonly [C in Exclude<ReasonCode, 'impossible'>]: Sentence<Reasons[C]> }

/** La prima riga di una scheda: una frase per ogni codice (formati.md, 6). */
export type SayingTexts = { readonly [C in SayingCode]: Sentence<Sayings[C]> }

/** Le due righe di un avviso: che cosa succede e a chi, e che cosa fare (SC-181). */
export interface NoticeLines { readonly first: string; readonly second: string }
export type NoticeTexts = {
  readonly [C in NoticeCode]: [keyof Facts[C]] extends [never] ? NoticeLines : (facts: Facts[C]) => NoticeLines
}

/**
 * I testi di un argomento: barre, tablet, schede, ciò che viene prima di giocare. Si dividono come è comodo, per esempio per
 * schermata, ma ogni testo sta dentro uno di questi gruppi, che dice quanto può essere lungo in tutte e due le lingue (SC-181):
 * `buttons` 26 caratteri, `refusals` 80, `info` (una ⓘ) 160 in due frasi, `words` tutto il resto, senza misura.
 * Una prova si ferma se un testo è troppo lungo, o se è fuori da questi gruppi.
 */
export interface Topic { readonly [name: string]: string | ((data: never) => string) | Topic }

/**
 * Una voce del manuale (SC-158): una domanda e al massimo quattro righe, ognuna con il suo «Portami lì». `section` è il nome che si legge a
 * sinistra. In «Primi passi» ogni riga ha invece `where`, dove si clicca (SC-175).
 */
export interface ManualEntry {
  readonly id: string
  readonly section: string
  readonly question: string
  readonly lines: readonly { readonly text: string; readonly where?: string; readonly goTo?: PageRequest }[]
  readonly picture?: string
}
