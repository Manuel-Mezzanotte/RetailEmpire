/** Una cosa che non va, e dove: il file, la riga come la conta un editor, la colonna, il motivo (docs/TECNICA.md, 4). */
export interface Problem { readonly file?: string; readonly line?: number; readonly column?: string; readonly text: string }

export function show(problem: Problem): string {
  const where = [problem.file, problem.line && `riga ${problem.line}`, problem.column && `colonna ${problem.column}`].filter(Boolean).join(', ')
  return where ? `${where}: ${problem.text}` : problem.text
}
