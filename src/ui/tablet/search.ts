// La ricerca fra gli arredi e fra i prodotti (SC-09).

/** Se si sta cercando qualcosa: degli spazi da soli non cercano niente. */
export const isSearch = (search: string): boolean => search.trim() !== ''

/** Se uno dei due nomi contiene ciò che si cerca, senza badare a maiuscole e accenti: quello della cosa, o quello della categoria in cui sta. */
export function sounds(search: string, name: string, category: string): boolean {
  const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(), wanted = plain(search.trim())
  return plain(name).includes(wanted) || plain(category).includes(wanted)
}
