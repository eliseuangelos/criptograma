import type { WordEntry } from '../types.ts';
import { normalizeWord } from './normalize.ts';

const tokenCache = new WeakMap<WordEntry, ReadonlySet<string>>();

/** Palavras da dica (normalizadas, com 4 ou mais letras). */
export function clueTokens(entry: WordEntry): ReadonlySet<string> {
  let tokens = tokenCache.get(entry);
  if (!tokens) {
    tokens = new Set(
      entry.clue
        .split(/[^\p{L}]+/u)
        .map(normalizeWord)
        .filter((t) => t.length >= 4),
    );
    tokenCache.set(entry, tokens);
  }
  return tokens;
}

/**
 * Duas palavras "se entregam" quando a dica de uma cita a outra, ou quando as dicas são idênticas.
 * O gerador evita colocá-las juntas no mesmo passatempo, para que nenhuma dica revele outra resposta
 * nem fique ambígua.
 */
export function cluesConflict(a: WordEntry, b: WordEntry): boolean {
  if (a.normalized === b.normalized) return true;
  if (normalizeWord(a.clue) === normalizeWord(b.clue)) return true;
  return clueTokens(a).has(b.normalized) || clueTokens(b).has(a.normalized);
}
