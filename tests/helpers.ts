import type { Bank, CategoryId, Puzzle, WordEntry } from '../src/types.ts';
import { normalizeWord } from '../src/lib/normalize.ts';
import { createCipherKey } from '../src/lib/cipher.ts';
import { createSeededRng } from '../src/lib/random.ts';

let clueCounter = 0;
/** Código de 3 letras (a–z) que torna cada dica de teste única, sem formar palavra de 4+ letras. */
export function uniqueCode(): string {
  const n = clueCounter++;
  const l = (x: number): string => String.fromCharCode(97 + (x % 26));
  return l(Math.floor(n / 676)) + l(Math.floor(n / 26)) + l(n);
}

export function makeEntry(word: string, category: CategoryId, extra: Partial<WordEntry> = {}): WordEntry {
  const normalized = normalizeWord(word);
  return {
    id: `${category.slice(0, 3)}_${normalized.toLowerCase()}`,
    word: word.toUpperCase(),
    normalized,
    length: normalized.length,
    category,
    subtype: 'teste',
    clue: `Dica ${uniqueCode()} do teste.`,
    tags: [],
    reference: 'Gênesis 1',
    sourceUrl: '',
    ...extra,
  };
}

export function makeBank(entries: WordEntry[]): Bank {
  const bank: Bank = {};
  for (const e of entries) (bank[e.length] ??= []).push(e);
  return bank;
}

/** Gera `n` palavras sintéticas distintas com `len` letras (AAAAB, AAAAC...). */
export function synthetic(prefix: string, len: number, n: number, category: CategoryId): WordEntry[] {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const out: WordEntry[] = [];
  for (let i = 0; i < n; i++) {
    const tail = letters[Math.floor(i / 26) % 26] + letters[i % 26];
    const word = (prefix + tail).padEnd(len, 'X').slice(0, len);
    out.push(makeEntry(word, category));
  }
  return out;
}

export function puzzleFrom(words: WordEntry[], message: string, length: number, seed = 1, paddedIds: string[] = []): Puzzle {
  return {
    id: 'teste',
    createdAt: new Date(0).toISOString(),
    config: { length: length as Puzzle['config']['length'], count: words.length, message, themeMode: 'auto' },
    message,
    words: words.map((entry) => ({ entry, padded: paddedIds.includes(entry.id) })),
    key: createCipherKey(createSeededRng(seed)),
    notes: [],
  };
}
