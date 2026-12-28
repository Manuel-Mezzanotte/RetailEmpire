// La lista dei lavori del proprietario (PA-128, SC-231). Ce n'è una sola, quindi si chiede senza `of`.
import type { CatalogId, Id, Named } from '../basics'
import type { OwnerWork } from '../commands'
import type { PageBase } from '../pages'

export interface TasksPage extends PageBase {
  readonly page: 'tasks'
  readonly tasks: readonly TaskItem[]                          // il primo è quello in corso, gli altri aspettano, in quest'ordine: la fila si vede da due in su
}
export interface TaskItem {
  readonly id: Id                                              // lo vogliono `owner.sort` e `owner.drop`. Resta lo stesso finché il lavoro è in lista, anche interrotto o spostato
  readonly work: OwnerWork['kind']                             // il suo nome e il suo segno. `serve` non si trascina, e niente gli va oltre (PA-34)
  /** La miniatura e, dopo il lavoro, il nome: «Monta: Scaffale a parete piccolo 2». `null` se adesso non c'è niente da portare. */
  readonly on: Named | { readonly product: CatalogId } | null
}
