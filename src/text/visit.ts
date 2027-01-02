// Le frasi intere della scheda di un cliente, nella lingua di chi gioca: le regole mandano solo i codici (docs/TECNICA.md, 6).
import type { ListItem, Visit } from '../shared/pages/customer'
import type { Thought } from '../shared/visitors'
import { nameOf } from '../catalog'
import { dayOf } from '../shared/slots'
import { visit as english } from './en/visit'
import { format, type Language } from './format'
import { endingOf } from './it/endings'
import { visit as italian } from './it/visit'

const TEXTS = { it: italian, en: english }

/** Sotto il nome: «Studentessa, 2 visite», «Famiglia di 3, 17 visite». Di chi è uscito, quando: «Studentessa, sabato 09:15» (SC-66). */
export function sayVisitor({ profile, woman, companions, visits, doing }: Pick<Visit, 'profile' | 'woman' | 'companions' | 'visits' | 'doing'>, language: Language): string {
  const { words } = TEXTS[language], { weekday, hour } = format[language]
  const who = profile === 'family' && companions > 0 ? words.family({ people: companions + 1 }) : (woman ? words.profilesHer : words.profiles)[profile]
  return `${who}, ${doing.is === 'left' ? `${weekday(dayOf(doing.at))} ${hour(doing.at)}` : words.visits({ visits })}`
}

/** Che cosa fa (CL-129): la riga piccola, che a volte non c'è, e quella in evidenza. */
export interface DoingLines { readonly small: string | null; readonly strong: string }
export function sayDoing({ doing, carrier, list }: Pick<Visit, 'doing' | 'carrier' | 'list'>, language: Language): DoingLines {
  const { words } = TEXTS[language]
  switch (doing.is) {
    case 'coming': return { small: null, strong: words.coming }
    case 'seeking': return { small: words.seeks, strong: nameOf(doing.product)[language] }
    case 'browsing': return { small: null, strong: words.browsing }
    case 'toCheckout': return { small: doing.full ? words.full[carrier] : words.done, strong: words.toCheckout }
    case 'inLine': return { small: words.done, strong: words.inLine({ minutes: doing.minutes }) }
    case 'paying': return { small: words.done, strong: words.paying }
    case 'leaving':
      if (doing.why) return { small: words.givesUp, strong: words.causes[doing.why.cause] }
      return { small: null, strong: list.some(({ cost }) => cost !== null) ? words.goesOut : words.goesOutEmpty }
    case 'left': return { small: null, strong: doing.why ? words.causes[doing.why.cause] : words.finished }
  }
}

/** Sotto un articolo della sua lista: quanto gli costa, se l'ha preso, o com'è andata (CL-129). */
export function sayArticle({ product, went, cost, extra }: Pick<ListItem, 'product' | 'went' | 'cost' | 'extra'>, language: Language): string {
  const { words } = TEXTS[language]
  switch (went) {
    case 'taken': return extra ? words.extra : cost === null ? '' : format[language].fullMoney(cost)
    case 'missing': case 'price': case 'noRoom': case 'notTaken': return words[went][endingOf(product)]
    default: return words[went]
  }
}

/** Un pensiero fra le virgolette: «Non trovo il latte fresco.» (CL-130). */
export function sayThought(thought: Thought, language: Language): string {
  // TypeScript non può legare da sé il codice al suo prodotto: li tiene insieme il tipo di `thought`
  const text = TEXTS[language].words.thinks[thought.is] as string | ((data: Thought) => string), said = typeof text === 'string' ? text : text(thought)
  return language === 'it' ? `«${said}»` : `“${said}”`
}
