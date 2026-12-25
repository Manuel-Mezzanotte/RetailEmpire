// Ciò che viene prima di giocare: registrazione, accesso, menu, nuova partita, caricamento, impostazioni, avviso a tutto schermo.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { plural } from '../format'
import type { Topic } from '../sentences'

export const entry = {
  /** Registrazione e accesso (SC-17, SC-18). */
  account: {
    words: {
      email: 'Email',
      username: 'Nome utente',
      password: 'Password',
      again: 'Conferma della password',
      who: 'Nome utente o email',
      // PA-05
      checkTwice: 'Controlla bene email e password: per ora non si possono cambiare né recuperare.',
    },
    buttons: {
      signUp: 'Registrati',
      signingUp: 'Creo l’account…',
      haveAccount: 'Ho già un account',
      signIn: 'Accedi',
      signingIn: 'Entro…',
      createAccount: 'Crea un account',
      signOut: 'Esci dall’account',
      signingOut: 'Esco…',
    },
    // PA-06 e PA-08
    refusals: {
      usernameTaken: 'Questo nome utente è già preso. Scegline un altro.',
      emailTaken: 'Con questa email c’è già un account. Accedi, oppure usane un’altra.',
      usernameMalformed: 'Usa da 3 a 20 caratteri: lettere, numeri, - e _. Il primo è una lettera.',
      emailMalformed: 'Controlla l’email: sembra scritta male.',
      passwordLength: 'La password deve avere da 8 a 64 caratteri.',
      passwordSameAsName: 'Scegli una password diversa dal nome utente e dall’email.',
      passwordsDiffer: 'Le due password non sono uguali.',
      wrongCredentials: 'Nome utente, email o password non corretti.',
      tooManyAttempts: ({ minutes }: { minutes: number }) => `Troppi tentativi. Riprova tra ${minutes} ${plural(minutes, 'minuto', 'minuti')}.`,
    },
  },
  /** Un indirizzo che non esiste. */
  notFound: {
    words: { nothingHere: 'Questa pagina non c’è.' },
    buttons: { toGame: 'Vai al gioco' },
  },
} satisfies Topic
