// L'account: che cosa si scrive per averne uno e per entrare, e che cosa risponde il sito (docs/tecnica/salvataggi.md, 4 e 7).
// Le regole di email, nome utente e password stanno qui una volta sola: la pagina le guarda quando si preme «Registrati», e il sito
// le riguarda da sé.

/** Chi è collegato. Il suo `id` va nell'intestazione di ogni richiesta (`PLAYER_HEADER`, ./saves.ts). */
export interface Player {
  readonly id: string
  readonly username: string          // com'è stato scritto: le maiuscole si vedono, anche se non contano (PA-02)
  readonly email: string             // si legge in «Account», e basta (PA-10): la sa solo chi è dentro
}

/** `POST /api/account`. La conferma della password la guarda solo la pagina: al sito arriva una volta. */
export interface SignUpRequest {
  readonly email: string
  readonly username: string
  readonly password: string
}
/** `POST /api/session` */
export interface SignInRequest {
  readonly who: string               // il nome utente oppure l'email (PA-07)
  readonly password: string
}
/** `DELETE /api/account`: per eliminarlo la password si riscrive (PA-12). Risponde {}, e chi l'ha chiesto è già fuori. */
export interface RemoveAccountRequest {
  readonly password: string
}
/** La risposta a chi si registra, a chi entra e a `GET /api/session`. `DELETE /api/session` risponde {}. */
export interface SessionAnswer {
  readonly player: Player
}

/** Che cosa non va in una registrazione, voce per voce (PA-06). Una voce che va bene non c'è. */
export interface SignUpProblems {
  readonly email?: 'malformed' | 'taken'
  readonly username?: 'malformed' | 'taken'
  readonly password?: 'length' | 'sameAsName'
}

/** Un nome utente o un'email come si conservano e si cercano: senza spazi attorno, e maiuscole e minuscole non contano (PA-02, PA-03). */
export const tidyName = (text: string): string => text.trim().toLowerCase()

/** PA-02. Senza la chiocciola: così un nome non si confonde mai con un'email. */
const USERNAME = /^[A-Za-z][A-Za-z0-9_-]{2,19}$/
/** La forma di un'email per better-auth: accettarne altre farebbe nascere un account in cui con l'email non si entra. Una prova le confronta. */
const EMAIL = /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/
const EMAIL_LENGTH = 254
const PASSWORD_LENGTH = { min: 8, max: 64 }
/** Quanto si può scrivere per entrare, contato come lo conta una casella: di più non può essere giusto. Un'emoji vale due. */
export const SIGN_IN_LIMITS = { who: EMAIL_LENGTH, password: PASSWORD_LENGTH.max * 2 } as const

/** Che cosa non va, senza chiedere al sito: nome ed email già presi li sa solo lui. */
export function signUpProblems({ email, username, password }: SignUpRequest): SignUpProblems {
  const address = email.trim(), name = username.trim()
  // un'emoji è un carattere solo, anche se nel testo ne occupa due
  const length = [...password].length
  const problems: { -readonly [Field in keyof SignUpProblems]: SignUpProblems[Field] } = {}
  if (address.length > EMAIL_LENGTH || !EMAIL.test(address)) problems.email = 'malformed'
  if (!USERNAME.test(name)) problems.username = 'malformed'
  if (length < PASSWORD_LENGTH.min || length > PASSWORD_LENGTH.max) problems.password = 'length'
  else if ([address, name].some((other) => other.toLowerCase() === password.toLowerCase())) problems.password = 'sameAsName'
  return problems
}
