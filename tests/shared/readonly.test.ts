import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { ROOT } from './doc'

/** I campi e gli elenchi che chi li riceve potrebbe cambiare. */
function changeable(source: string): string[] {
  const tree = ts.createSourceFile('format.ts', source, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const report = (node: ts.Node) => {
    found.push(`riga ${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}: ${node.getText(tree).split('\n')[0]}`)
  }
  /** Dentro `Readonly<…>`, anche attraverso le alternative di un'unione. */
  const wrapped = (node: ts.Node): boolean => {
    const parent = node.parent
    if (ts.isUnionTypeNode(parent) || ts.isIntersectionTypeNode(parent) || ts.isParenthesizedTypeNode(parent)) return wrapped(parent)
    return ts.isTypeReferenceNode(parent) && parent.typeName.getText(tree) === 'Readonly'
  }
  const visit = (node: ts.Node): void => {
    if (ts.isPropertySignature(node)) {
      const marked = node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ReadonlyKeyword)
      if (!marked && !(ts.isTypeLiteralNode(node.parent) && wrapped(node.parent))) report(node)
    }
    if (ts.isMappedTypeNode(node) && !node.readonlyToken && !wrapped(node)) report(node)
    if (ts.isArrayTypeNode(node) || ts.isTupleTypeNode(node)) {
      if (!(ts.isTypeOperatorNode(node.parent) && node.parent.operator === ts.SyntaxKind.ReadonlyKeyword)) report(node)
    }
    if (ts.isTypeReferenceNode(node) && /^(Array|Map|Set|Record)$/.test(node.typeName.getText(tree)) && !wrapped(node)) report(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

test('formati, regola 1: ciò che si riceve in un formato si può solo leggere', () => {
  const folder = path.join(ROOT, 'src/shared')
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts')).sort()
  assert.ok(files.includes('frame.ts') && files.includes(path.join('pages', 'furniture.ts')), 'la prova non ha trovato i file dei formati')
  for (const name of files) assert.deepEqual(changeable(readFileSync(path.join(folder, name), 'utf8')), [], name)
})

test('formati, regola 1: il controllo si accorge di ciò che si potrebbe cambiare', () => {
  for (const fine of ['interface A { readonly a: number }', 'type A = Readonly<{ a: 1 } | { b: 2 }>', 'type A = { readonly a: 1 } & Readonly<{ b: readonly 2[] }>']) {
    assert.deepEqual(changeable(fine), [], fine)
  }
  for (const wrong of [
    'interface A { a: number }',
    'interface A { readonly a: number[] }',
    'interface A { readonly a: [number, number] }',
    'interface A { readonly a: Record<string, number> }',
    'type A = { [K in "a"]: K }',
    // Readonly vale solo per i campi più esterni: quelli dentro si segnano a parte
    'type A = Readonly<{ a: { b: 1 } }>',
  ]) assert.equal(changeable(wrong).length, 1, wrong)
})
