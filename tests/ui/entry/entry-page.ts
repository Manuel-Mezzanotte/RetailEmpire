// Registrazione, accesso e menu, per le prove che ci passano: come si trovano le cose nella pagina, e come ci si registra.
import type { Locator, Page, Worker } from 'playwright-core'
import type { Person } from '../../server/somebody'

export const button = (page: Page, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
export const field = (page: Page, label: string): Locator => page.getByLabel(label, { exact: true })
/** Il messaggio sotto una casella; vuoto se va bene. */
export const messageOf = (page: Page, label: string): Promise<string> => field(page, label).evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.innerText ?? '')
/** Il messaggio sopra il pulsante. Next ne ha uno suo, sempre vuoto, fuori dalla schermata. */
export const problem = (page: Page): Locator => page.getByRole('main').getByRole('alert')
export const inMenu = (page: Page): Locator => button(page, 'Esci dall’account')

export async function writeSignUp(page: Page, { email, username, password }: Person, again = password): Promise<void> {
  await field(page, 'Email').fill(email)
  await field(page, 'Nome utente').fill(username)
  await field(page, 'Password').fill(password)
  await field(page, 'Conferma della password').fill(again)
}
export async function signUp(page: Page, person: Person): Promise<void> {
  await writeSignUp(page, person)
  await button(page, 'Registrati').click()
  await inMenu(page).waitFor()
}
export async function writeSignIn(page: Page, who: string, password: string): Promise<void> {
  await field(page, 'Nome utente o email').fill(who)
  await field(page, 'Password').fill(password)
}
/** Se in una casella c'è ancora quel testo. Una password non finisce in ciò che la prova stampa. */
export const holds = async (page: Page, label: string, text: string): Promise<boolean> => await field(page, label).inputValue() === text

/** Quante richieste sono partite verso un indirizzo del sito, da adesso in poi. */
export function countRequests(page: Page, line: string): () => number {
  let sent = 0
  page.on('request', (request) => { if (`${request.method()} ${new URL(request.url()).pathname}` === line) sent++ })
  return () => sent
}

/** I processi accesi, per nome: `saves` dura quanto l'accesso, `rules` quanto una partita. `sounds` non conta: prepara i suoni dopo il primo clic e si spegne da solo. */
export async function processes(page: Page): Promise<string[]> {
  return (await Promise.all(page.workers().map(nameOf))).filter((name): name is string => name !== null && name !== 'sounds').sort()
}
export async function process(page: Page, name: 'rules' | 'saves'): Promise<Worker> {
  for (const worker of page.workers()) if (await nameOf(worker) === name) return worker
  throw new Error(`il processo «${name}» non è acceso`)
}
/** `null` se si è spento proprio mentre glielo si chiedeva. */
const nameOf = (worker: Worker): Promise<string | null> => worker.evaluate<string>('self.name').catch((error: unknown) => {
  if (error instanceof Error && error.message.includes('has been closed')) return null
  throw error
})
