// La ricerca fra gli arredi e fra i prodotti (SC-09).

/** Se si sta cercando qualcosa: degli spazi da soli non cercano niente. */
export const isSearch = (search: string): boolean => search.trim() !== ''

/** Se il nome contiene ciò che si cerca, senza badare a maiuscole e accenti. */
export function sounds(search: string, name: string): boolean {
  const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
  return plain(name).includes(plain(search.trim()))
}
