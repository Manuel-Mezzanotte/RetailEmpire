// Ciò che i pezzi comuni dell'interfaccia dicono da soli, in qualunque schermata stiano (src/ui/parts).
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import type { Topic } from '../sentences'

export const parts = {
  buttons: {
    cancel: 'Annulla',
    manual: 'Leggi nel manuale',
  },
  words: {
    // fermando il mouse su un'icona, o letti ad alta voce
    showPassword: 'Mostra la password',
    hidePassword: 'Nascondi la password',
    explain: ({ about }: { about: string }) => `Che cosa vuol dire: ${about}`,
    language: 'Lingua',
    // SC-169: la causa, poi che cosa fare
    smallWindow: 'Risoluzione troppo bassa per giocare.',
    widen: 'Allarga la finestra o passa a schermo intero.',
  },
} satisfies Topic
