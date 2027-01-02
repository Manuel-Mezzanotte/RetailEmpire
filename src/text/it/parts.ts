// Ciò che i pezzi comuni dell'interfaccia dicono da soli, in qualunque schermata stiano (src/ui/parts).
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import type { Topic } from '../sentences'

export const parts = {
  buttons: {
    cancel: 'Annulla',
    manual: 'Leggi nel manuale',
    retry: 'Riprova',
  },
  words: {
    // fermando il mouse su un'icona, o letti ad alta voce
    showPassword: 'Mostra la password',
    hidePassword: 'Nascondi la password',
    explain: ({ about }: { about: string }) => `Che cosa vuol dire: ${about}`,
    language: 'Lingua',
    close: 'Chiudi',
    // la ✕ dentro una ricerca
    clear: 'Cancella ciò che cerchi',
    showIt: 'Porta la vista qui',
    // quante lettere si sono usate, dentro la casella: «20 su 24»
    used: ({ used, most }: { used: number; most: number }) => `${used} su ${most}`,
    // il «‹» di SC-04: sullo schermo si legge solo il nome della pagina
    backTo: ({ page }: { page: string }) => `Indietro: ${page}`,
    // SC-193
    pageBroken: 'Questa pagina si è fermata.',
    // SC-12
    noAnswer: 'Non riesco a collegarmi. Riprova tra poco.',
    // SC-169: la causa, poi che cosa fare
    smallWindow: 'Risoluzione troppo bassa per giocare.',
    widen: 'Allarga la finestra o passa a schermo intero.',
  },
} satisfies Topic
