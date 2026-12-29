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
  /** Il menu (PA-14, SC-21). */
  menu: {
    buttons: { newGame: 'Nuova partita' },
  },
  /** «Nuova partita» (SC-22). */
  newGame: {
    words: {
      title: 'Nuova partita',
      name: 'Nome del negozio',
      symbol: 'Simbolo',
      main: 'Principale',
      second: 'Secondario',
      avatar: 'Avatar',
      female: 'Femminile',
      male: 'Maschile',
      // SC-189
      forGood: 'Nome, simbolo e avatar poi non si cambiano.',
      // letti ad alta voce, o fermandoci sopra il mouse
      sign: 'L’insegna del tuo negozio',
      taken: ({ color }: { color: string }) => `${color}, già scelto nell’altra riga`,
      // AS-46, con i nomi di src/shared/symbols/shop.json
      symbols: {
        basket: 'Cestino', cart: 'Carrello', apple: 'Mela', carrot: 'Carota', bread: 'Pane', bottle: 'Bottiglia',
        leaf: 'Foglia', sun: 'Sole', star: 'Stella', house: 'Casetta', crown: 'Corona', check: 'Spunta',
      },
      // PA-21, SC-190
      colors: { 24: 'Verde', 25: 'Arancio', 26: 'Blu', 27: 'Lampone', 28: 'Viola', 29: 'Verde scuro' },
    },
    buttons: {
      toMenu: 'Menu',
      create: 'Crea partita',
      creating: 'Creo la partita…',
    },
    // PA-19
    refusals: {
      nameMalformed: 'Usa da 2 a 24 caratteri, con almeno una lettera o una cifra.',
      notOnSign: ({ signs }: { signs: string }) => `Sull’insegna non si può scrivere: ${signs}`,
    },
  },
  /** Il caricamento (SC-25), e ciò che si legge se si ferma. */
  loading: {
    words: {
      download: 'Scarico i modelli',
      prepare: 'Preparo il negozio',
      noDownload: 'Non riesco a scaricare i modelli.',
      noPrepare: 'Non riesco a preparare il negozio.',
      stopped: 'Il negozio si è fermato.',
    },
    buttons: { toMenu: 'Torna al menu' },
  },
  /** Da qui non si può giocare: lo si dice prima di chiedere un account (SC-20, SC-26). */
  cannotPlay: {
    words: {
      touch: 'Si gioca da un computer, con mouse e tastiera.',
      browser: 'Questo browser non riesce a mostrare il negozio.',
      another: 'Aggiornalo o provane un altro.',
    },
  },
  /** Le pagine delle impostazioni (SC-150). «Partita» ha i suoi testi in saves.ts. */
  settings: {
    words: {
      pages: 'Pagine',
      game: 'Partita',
      sounds: 'Suoni',
      // il tasto sotto ogni volume (SC-155)
      turnOff: ({ name }: { name: string }) => `Spegni: ${name}`,
      turnOn: ({ name }: { name: string }) => `Riaccendi: ${name}`,
    },
    buttons: { firstVolumes: 'Volumi iniziali', allOff: 'Tutto a zero' },
    // i volumi di AS-110, e nella ⓘ che cosa regola ognuno
    names: { words: { all: 'Generale', notices: 'Avvisi', tills: 'Casse', door: 'Porta', steps: 'Passi', work: 'Scaffali e lavori', outside: 'Fuori', clicks: 'Pulsanti' } },
    what: {
      words: {
        all: 'Tutti insieme',
        notices: 'Un problema, un livello nuovo',
        tills: 'Il lettore di codici e l’incasso',
        door: 'Chi entra, l’apertura e la chiusura',
        steps: 'Chi cammina vicino',
        work: 'Merce, colli, frigoriferi e montaggi',
        outside: 'Il camion',
        clicks: 'I clic e il tablet',
      },
    },
  },
  /** Un indirizzo che non esiste. */
  notFound: {
    words: { nothingHere: 'Questa pagina non c’è.' },
    buttons: { toGame: 'Vai al gioco' },
  },
} satisfies Topic
