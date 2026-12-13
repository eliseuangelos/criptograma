import { AUX_LENGTH, LENGTH_OPTIONS } from '../types.ts';
import type { Bank, ThemeDef, WordEntry } from '../types.ts';

type FetchLike = (input: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Carrega os JSON do banco (public/data) a partir de caminhos relativos ao site. */
export async function loadBank(baseUrl: string, fetchImpl: FetchLike = (u) => fetch(u)): Promise<Bank> {
  const bank: Bank = {};
  await Promise.all(
    [AUX_LENGTH, ...LENGTH_OPTIONS].map(async (len) => {
      const url = `${baseUrl}data/words-${len}.json`;
      const res = await fetchImpl(url);
      if (!res.ok) throw new Error(`Não foi possível carregar ${url} (HTTP ${res.status}).`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error(`${url} não contém uma lista de palavras.`);
      bank[len] = data as WordEntry[];
    }),
  );
  return bank;
}

/** Temas são opcionais: se faltarem, a seleção segue apenas a ordem das categorias. */
export async function loadThemes(baseUrl: string, fetchImpl: FetchLike = (u) => fetch(u)): Promise<ThemeDef[]> {
  try {
    const res = await fetchImpl(`${baseUrl}data/themes.json`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as ThemeDef[]) : [];
  } catch {
    return [];
  }
}

export function countBank(bank: Bank): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [len, list] of Object.entries(bank)) out[Number(len)] = list.length;
  return out;
}
