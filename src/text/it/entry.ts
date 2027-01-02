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
      remove: 'Elimina l’account',
      removing: 'Elimino…',
    },
    // prima di eliminarlo (PA-11, PA-12)
    removing: {
      words: {
        question: 'Eliminare l’account?',
        forGood: 'Non si può tornare indietro.',
        vanish: 'Spariscono anche queste partite. Non si può tornare indietro.',
        password: 'La tua password',
      },
      refusals: { wrong: 'La password non è quella giusta.' },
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
      // PA-24, PA-25
      difficulty: 'Difficoltà',
      levels: { easy: 'Facile', normal: 'Medio', hard: 'Difficile' },
      changes: { patience: 'Pazienza dei clienti', bills: 'Spese di ogni giorno', prices: 'Prezzi accettati' },
      usual: 'normale',
      // SC-189
      forGood: 'Simbolo, avatar e difficoltà poi non si cambiano.',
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
      general: 'Gioco',
      sounds: 'Suoni',
      controls: 'Comandi',
      account: 'Account',
      language: 'Lingua',
      quality: 'Qualità grafica',
      // il cartello sulla porta, sopra il nome della lingua (SC-154)
      open: 'Aperto',
      // il tasto sotto ogni volume (SC-155)
      turnOff: ({ name }: { name: string }) => `Spegni: ${name}`,
      turnOn: ({ name }: { name: string }) => `Riaccendi: ${name}`,
    },
    buttons: { firstVolumes: 'Volumi iniziali', allOff: 'Tutto a zero' },
    // i volumi di AS-110, e nella ⓘ che cosa regola ognuno
    names: { words: { all: 'Generale', tills: 'Casse', door: 'Porta', notices: 'Avvisi', work: 'Lavori', outside: 'Fuori', people: 'Gente' } },
    what: {
      words: {
        all: 'Tutti insieme',
        tills: 'Il lettore di codici e l’incasso',
        door: 'Chi entra, l’apertura e la chiusura',
        notices: 'Un problema, un livello nuovo',
        work: 'Arredi posati e montati, «Non si può»',
        outside: 'Il camion',
        people: 'Le voci, dove c’è tanta gente',
      },
    },
    qualities: { words: { low: 'Bassa', medium: 'Media', high: 'Alta' } },
    // SC-164 e SC-165
    controls: {
      groups: { words: { mouse: 'Mouse', view: 'Vista', shop: 'Negozio' } },
      does: {
        words: {
          choose: 'Sceglie',
          move: 'Sposta la vista',
          sendOwner: 'Manda il proprietario',
          turn: 'Gira la vista',
          zoom: 'Avvicina e allontana',
          another: 'Compra un altro uguale',
          all: 'Tutto il negozio',
          owner: 'Vai da te',
          walls: 'Muri alti o bassi',
          outside: 'Vista da fuori',
          grid: 'Griglia sul pavimento',
          pause: 'Pausa',
          main: 'Pulsante principale',
          close: 'Chiude',
          opening: 'Apertura',
          rotate: 'Ruota l’arredo',
          sections: 'Costruisci, Prodotti, Finanze',
          notices: 'Avvisi',
          manual: 'Manuale',
        },
      },
      keys: { words: { shift: 'Maiusc', space: 'Spazio', enter: 'Invio' } },
      // che cosa si fa con il mouse, per chi legge ad alta voce
      gestures: { words: { left: 'Clic sinistro', leftDrag: 'Sinistro trascinato', right: 'Clic destro', rightDrag: 'Destro trascinato', wheel: 'Rotella' } },
    },
  },
  /** Un indirizzo che non esiste. */
  notFound: {
    words: { nothingHere: 'Questa pagina non c’è.' },
    buttons: { toGame: 'Vai al gioco' },
  },
} satisfies Topic
