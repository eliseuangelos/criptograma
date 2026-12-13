import type { Rng } from '../types.ts';

/** Gerador criptograficamente seguro (crypto.getRandomValues) com rejeição para evitar viés. */
export function createSecureRng(): Rng {
  return {
    int(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 0x100000000) {
        throw new RangeError('maxExclusive deve ser um inteiro entre 1 e 2^32.');
      }
      const c = globalThis.crypto;
      if (!c || typeof c.getRandomValues !== 'function') {
        return Math.floor(Math.random() * maxExclusive);
      }
      const limit = 0x100000000 - (0x100000000 % maxExclusive);
      const buf = new Uint32Array(1);
      let x = 0;
      do {
        c.getRandomValues(buf);
        x = buf[0];
      } while (x >= limit);
      return x % maxExclusive;
    },
  };
}

/** Gerador determinístico (mulberry32). Usado somente em testes. */
export function createSeededRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { int: (maxExclusive: number) => Math.floor(next() * maxExclusive) };
}

/** Embaralhamento Fisher–Yates (retorna uma cópia; o original não é alterado). */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}
