// Il nome del negozio (PA-19). «Nuova partita» lo guarda mentre lo si scrive; nella partita entra già a posto. Poi si cambia dall'insegna, con `shop.name` (PA-26).

const LENGTH = { min: 2, max: 24 }
/** Di quanti caratteri che sull'insegna non ci sono si dice, al massimo: in un messaggio non ci starebbero tutti. */
export const MOST_SIGNS = 5
/** I caratteri già pronti per l'insegna, spazio compreso. */
const READY = /^[A-Za-zÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝàáâãäåæçèéêëìíîïñòóôõöøùúûüýÿß0-9 '&.-]$/
/** Quelli che da soli non fanno un nome. */
const SIGNS = /^[ '&.-]*$/

/** Un nome senza spazi attorno e senza ciò che non si vede. Copiando da un'altra pagina arrivano anche spazi e segni invisibili. */
export const tidyText = (text: string): string => text.normalize('NFC').replace(/\s/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, '').trim()

/** Il nome com'è sull'insegna, con l'apostrofo dritto. Con un segno invisibile nel messaggio non si capirebbe quale carattere non va. */
export const tidyShopName = (text: string): string => tidyText(text.replace(/[‘’]/g, "'"))

/** Una lettera con i suoi accenti, o un'emoji con ciò che la colora, è un carattere solo. */
const signsOf = (name: string): readonly string[] => name.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []

/** Che cosa non va in un nome già a posto. `strange`: i caratteri che sull'insegna non ci sono, ognuno una volta. */
export type ShopNameProblem = 'empty' | 'short' | 'long' | 'noLetters' | { readonly strange: readonly string[] }

export function shopNameProblem(name: string): ShopNameProblem | null {
  const signs = signsOf(name), strange = [...new Set(signs.filter((sign) => !READY.test(sign)))]
  if (strange.length > 0) return { strange }
  if (signs.length === 0) return 'empty'
  if (signs.length < LENGTH.min) return 'short'
  if (signs.length > LENGTH.max) return 'long'
  return SIGNS.test(name) ? 'noLetters' : null
}

/** Ciò che l'insegna può far vedere di un nome mentre lo si scrive, anche se è ancora da correggere. */
export const shownOnSign = (name: string): string => signsOf(name).filter((sign) => READY.test(sign)).slice(0, LENGTH.max).join('')
