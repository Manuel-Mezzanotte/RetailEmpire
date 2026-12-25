// Come sono fatti un'email, un nome utente e una password (docs/progetto/01-partita-e-tempo.md, PA-02, PA-03, PA-04).
import assert from 'node:assert/strict'
import test from 'node:test'
import { z } from 'zod'
import { SIGN_IN_LIMITS, type SignUpProblems, signUpProblems, tidyName } from '@/shared/account'

const GOOD = { email: 'marta@example.com', username: 'Marta', password: 'tre pesci rossi' }
const problem = <Field extends keyof SignUpProblems>(field: Field, value: string) => signUpProblems({ ...GOOD, [field]: value })[field]

test('PA-02: un nome utente ha da 3 a 20 caratteri fra lettere senza accenti, cifre, - e _, e comincia con una lettera', () => {
  for (const right of ['abc', 'Marta', 'a-_', 'm4rta_rossi-89', 'a'.repeat(20), '  marta  ']) assert.equal(problem('username', right), undefined, right)
  // il segno dei gradi Kelvin sembra una K, e in minuscolo lo diventa
  for (const wrong of ['', 'ab', ' ab ', 'a'.repeat(21), '1abc', '-abc', '_abc', 'mar ta', 'màrta', 'marta.rossi', 'marta@casa', 'marta!', 'Ångström', '\u212Aarta', 'марта', 'marta\n!']) {
    assert.equal(problem('username', wrong), 'malformed', wrong)
  }
  assert.equal(tidyName('  MARTA_Rossi '), 'marta_rossi')
})

test('PA-03: un’email ha la forma di un’email, al massimo 254 caratteri, e gli spazi attorno non contano', () => {
  const long = (length: number) => `${'a'.repeat(length - 12)}@example.com`
  for (const right of ['marta@example.com', '  Marta.Rossi+gioco@Posta.Example.IT ', "o'connor@example.com", 'a@b.it', long(254)]) assert.equal(problem('email', right), undefined, right)
  for (const wrong of ['', 'marta', 'marta@', '@example.com', 'marta@example', 'marta@@example.com', 'mar ta@example.com', 'marta@example.com, luca@example.com', 'marta@example..com', long(255)]) {
    assert.equal(problem('email', wrong), 'malformed', wrong)
  }
})

test('PA-03: la forma di un’email è la stessa della libreria: altrimenti ci si registra con un’email con cui poi non si entra', () => {
  const library = z.email(), parts = ['', 'a', 'A9', '.', 'a.b', '.a', 'a.', 'a..b', '-', 'a-', '-a', '_', "'", "a'", '+', 'a+b', 'à', ' ', '"a b"', 'a@b']
  const ends = ['', 'b', 'b.it', 'b.c.it', '.it', 'b.', 'b.i', 'b.1t', '-b.it', 'b-.it', 'b_.it', '9.it', 'b.it.', 'è.it', 'b.xn--p1ai', '[1.2.3.4]', '1.2.3.4']
  for (const part of parts) for (const end of ends) {
    const email = `${part}@${end}`
    if (email.trim() === email) assert.equal(problem('email', email) === undefined, library.safeParse(email).success, email)
  }
})

test('PA-04: una password ha da 8 a 64 caratteri qualunque, e non è uguale al nome utente o all’email', () => {
  for (const right of ['a'.repeat(8), 'a'.repeat(64), '        ', ' a b c d ', 'è'.repeat(8), '💥'.repeat(8), '💥'.repeat(64), 'Marta123', 'marta@example.co']) assert.equal(problem('password', right), undefined, right)
  for (const wrong of ['', 'a'.repeat(7), 'a'.repeat(65), '💥'.repeat(7), '💥'.repeat(65)]) assert.equal(problem('password', wrong), 'length', wrong)
  const like = { username: 'marta_rossi', email: ' marta@example.com ' }
  for (const password of ['marta_rossi', 'MARTA_Rossi', 'marta@example.com', 'Marta@Example.com']) assert.deepEqual(signUpProblems({ ...like, password }), { password: 'sameAsName' }, password)
  // ciò che si può scrivere per entrare basta per la password più lunga
  assert.equal('💥'.repeat(64).length, SIGN_IN_LIMITS.password)
})

test('PA-06: ogni voce che non va ha il suo motivo, tutte insieme', () => {
  assert.deepEqual(signUpProblems(GOOD), {})
  assert.deepEqual(signUpProblems({ email: '', username: '', password: '' }), { email: 'malformed', username: 'malformed', password: 'length' })
})
