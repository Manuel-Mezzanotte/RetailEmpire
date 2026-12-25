// Gli esempi di docs/tecnica/formati.md, letti dal documento: se uno cambia lì e non nel codice, o il contrario, la prova si ferma.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const TEXT = readFileSync(path.join(ROOT, 'docs/tecnica/formati.md'), 'utf8')

function only(found: readonly string[], start: string): string {
  if (found.length !== 1) throw new Error(`in formati.md gli esempi che cominciano con «${start}» sono ${found.length}, doveva essercene uno`)
  return found[0]
}

/** L'esempio scritto fra apici rovesciati, dentro il testo. */
export function jsonExample(start: string): unknown {
  return JSON.parse(only([...TEXT.matchAll(/`(\{ "[^`]*\})`/g)].map((match) => match[1]).filter((json) => json.startsWith(start)), start))
}

/** L'oggetto scritto da solo in un blocco di codice. */
export function objectExample(start: string): unknown {
  const code = only([...TEXT.matchAll(/```ts\n([\s\S]*?)```/g)].map((match) => match[1].trim()).filter((block) => block.startsWith(start)), start)
  const statement = ts.createSourceFile('example.ts', `(${code})`, ts.ScriptTarget.Latest).statements[0]
  if (!ts.isExpressionStatement(statement)) throw new Error(`l'esempio «${start}» non è un oggetto`)
  return valueOf(statement.expression)
}

/** Il valore di un oggetto scritto come codice: solo testi, numeri, sì e no, `null`, elenchi e oggetti. */
function valueOf(node: ts.Expression): unknown {
  if (ts.isParenthesizedExpression(node)) return valueOf(node.expression)
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false
  if (node.kind === ts.SyntaxKind.NullKeyword) return null
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(valueOf)
  if (ts.isObjectLiteralExpression(node)) {
    return Object.fromEntries(node.properties.map((property) => {
      if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name)) throw new Error('nell’esempio c’è un campo che non so leggere')
      return [property.name.text, valueOf(property.initializer)]
    }))
  }
  throw new Error(`nell'esempio c'è qualcosa che non so leggere: ${ts.SyntaxKind[node.kind]}`)
}

/** La riga di un file del catalogo, com'è scritta in formati.md: senza le note, che lì sono tre puntini. */
export function csvExample(start: string): string {
  return only([...TEXT.matchAll(/^`([^`\n]*;)…`$/gm)].map((match) => match[1]).filter((row) => row.startsWith(start)), start)
}
