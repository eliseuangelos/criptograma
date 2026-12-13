const COMBINING_MARKS = /[\u0300-\u036f]/g;

/** Normalização do vocabulário: sem acentos/cedilha, MAIÚSCULAS e somente A–Z. */
export function normalizeWord(input: string): string {
  return input.normalize('NFD').replace(COMBINING_MARKS, '').toUpperCase().replace(/[^A-Z]/g, '');
}

/** Normalização de tags e palavras-chave: minúsculas, sem acentos, somente a–z e 0–9. */
export function normalizeKeyword(input: string): string {
  return input.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Se `ch` for uma letra latina (com ou sem acento) devolve a letra A–Z correspondente.
 * Qualquer outro caractere (espaço, pontuação, número, "ß"...) devolve null e é preservado como está.
 */
export function toCipherLetter(ch: string): string | null {
  const n = normalizeWord(ch);
  return n.length === 1 ? n : null;
}
