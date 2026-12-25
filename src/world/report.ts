/** Dove arrivano gli errori del negozio (docs/TECNICA.md, 8): la riga che si è rotta si legge nella console; alla pagina lo dice `broken`. */
export function report(error: unknown): void { console.error(error) }

/** Che cosa si è rotto, in parole. */
export function inWords(error: unknown): string { return error instanceof Error ? error.message : String(error) }
