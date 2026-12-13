import type { Guesses } from '../types.ts';
import { toCipherLetter } from './normalize.ts';

export type SetGuessResult =
  | { ok: true; guesses: Guesses }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'conflict'; letter: string; otherSymbolId: string };

/**
 * Atribui uma letra a um símbolo. Como as respostas ficam indexadas pelo SÍMBOLO,
 * todas as células com o mesmo símbolo (mensagem e palavras) mostram a letra ao mesmo tempo.
 * Uma letra nunca pode estar associada a dois símbolos: nesse caso o estado anterior é mantido.
 */
export function setGuess(guesses: Guesses, symbolId: string, raw: string): SetGuessResult {
  const letter = toCipherLetter(raw);
  if (!letter) return { ok: false, reason: 'invalid' };
  for (const [other, value] of Object.entries(guesses)) {
    if (other !== symbolId && value === letter) {
      return { ok: false, reason: 'conflict', letter, otherSymbolId: other };
    }
  }
  if (guesses[symbolId] === letter) return { ok: true, guesses };
  return { ok: true, guesses: { ...guesses, [symbolId]: letter } };
}

export function clearGuess(guesses: Guesses, symbolId: string): Guesses {
  if (!(symbolId in guesses)) return guesses;
  const next: Guesses = { ...guesses };
  delete next[symbolId];
  return next;
}

export interface Progress {
  filled: number;
  total: number;
}

/** Progresso = símbolos já preenchidos (não revela se estão certos). */
export function progressOf(guesses: Guesses, usedSymbols: readonly string[]): Progress {
  return { filled: usedSymbols.filter((s) => Boolean(guesses[s])).length, total: usedSymbols.length };
}

/** Resolvido quando todo símbolo usado recebeu exatamente a sua letra. */
export function isSolved(guesses: Guesses, letterBySymbol: Record<string, string>): boolean {
  const symbols = Object.keys(letterBySymbol);
  return symbols.length > 0 && symbols.every((s) => guesses[s] === letterBySymbol[s]);
}

/** Próxima posição (após `from`, com volta ao início) cujo símbolo ainda não foi respondido. */
export function findNextEmpty(flat: readonly { pos: number; symbolId: string }[], from: number, guesses: Guesses): number | null {
  const n = flat.length;
  for (let step = 1; step < n; step++) {
    const cell = flat[(from + step) % n];
    if (!guesses[cell.symbolId]) return cell.pos;
  }
  return null;
}
