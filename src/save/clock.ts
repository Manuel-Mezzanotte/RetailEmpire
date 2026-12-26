/** Chiama `run` fra tanti millisecondi. Restituisce ciò che lo annulla. */
export function after(time: number, run: () => void): () => void {
  const timer = setTimeout(run, time)
  return () => clearTimeout(timer)
}
