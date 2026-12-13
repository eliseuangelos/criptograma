import { DEFAULT_CATEGORY_ORDER } from '../types.ts';
import type { Bank, CategoryId, PuzzleWord, Rng, ThemeMode, WordEntry } from '../types.ts';
import type { Usage } from './history.ts';
import { cluesConflict } from './clues.ts';
import { shuffle } from './random.ts';
import { themeScore } from './themes.ts';

export interface SelectionInput {
  bank: Bank;
  length: number;
  count: number;
  themeMode: ThemeMode;
  messageTags: ReadonlySet<string>;
  usage: Usage;
  rng: Rng;
}

export interface SelectionResult {
  words: PuzzleWord[];
  notes: string[];
  exactCount: number;
  reducedCount: number;
  composition: Record<CategoryId, number>;
}

/** Ordem de prioridade das categorias. Escolhendo uma categoria, ela vem primeiro; as demais são reservas. */
export function categoryOrder(mode: ThemeMode): CategoryId[] {
  if (mode === 'auto') return [...DEFAULT_CATEGORY_ORDER];
  return [mode, ...DEFAULT_CATEGORY_ORDER.filter((c) => c !== mode)];
}

/** Palavras usadas nos últimos N passatempos só voltam se não houver alternativa. */
export const RECENT_WINDOW = 12;

interface Ranked {
  entry: WordEntry;
  index: number;
  fresh: boolean;
  recent: boolean;
  age: number;
  cat: number;
  score: number;
}

/**
 * Ordena os candidatos. Critérios, em ordem:
 *  1. palavras inéditas (nunca usadas) antes das já usadas;
 *  2. entre as já usadas, as que NÃO saíram nos últimos RECENT_WINDOW passatempos antes das recentes
 *     (a afinidade temática não fura essa regra: nada de repetir as mesmas palavras em sequência);
 *  3. no modo automático, palavras relacionadas à mensagem antes das demais,
 *     e entre elas as de maior afinidade temática primeiro;
 *  4. categoria (bíblicas → animais → plantas e natureza);
 *  5. entre as já usadas, as mais antigas primeiro (retorno gradual);
 *  6. desempate pela ordem do embaralhamento Fisher–Yates (aleatório).
 */
export function rankCandidates(pool: readonly WordEntry[], input: SelectionInput): WordEntry[] {
  const order = categoryOrder(input.themeMode);
  const useTheme = input.themeMode === 'auto' && input.messageTags.size > 0;
  let latest = -1;
  for (const u of input.usage.values()) if (u.lastSeq > latest) latest = u.lastSeq;
  const recentFrom = latest - RECENT_WINDOW + 1;
  const ranked: Ranked[] = shuffle(pool, input.rng).map((entry, index) => {
    const used = input.usage.get(entry.id);
    return {
      entry,
      index,
      fresh: !used,
      recent: used !== undefined && used.lastSeq >= recentFrom,
      age: used ? used.lastSeq : -1,
      cat: order.indexOf(entry.category),
      score: useTheme ? themeScore(entry, input.messageTags) : 0,
    };
  });
  ranked.sort(
    (a, b) =>
      Number(b.fresh) - Number(a.fresh) ||
      Number(a.recent) - Number(b.recent) ||
      b.score - a.score ||
      a.cat - b.cat ||
      a.age - b.age ||
      a.index - b.index,
  );
  return ranked.map((r) => r.entry);
}

/**
 * Seleciona as palavras auxiliares:
 *  1–3. tamanho exato, na ordem das categorias (com reservas);
 *  Dicas que se entregam (a dica de uma cita a outra) ou idênticas não entram juntas, salvo se faltar opção.
 *  4.   somente se TODAS as palavras de tamanho exato (das três categorias) já foram usadas
 *       neste passatempo e ainda faltam vagas: palavras com uma letra a menos (última célula bloqueada).
 * Nunca inventa palavras: se não houver o suficiente, devolve menos e informa nas notas.
 */
export function selectWords(input: SelectionInput): SelectionResult {
  const chosen: PuzzleWord[] = [];
  const taken = new Set<string>();

  const take = (len: number, padded: boolean): number => {
    if (len < 1) return 0;
    const pool = (input.bank[len] ?? []).filter((e) => e.normalized.length === len && !taken.has(e.normalized));
    const ranked = rankCandidates(pool, input);
    let added = 0;
    const add = (entry: WordEntry): void => {
      taken.add(entry.normalized);
      chosen.push({ entry, padded });
      added++;
    };
    // 1ª passada: não junta palavras cujas dicas se entregam (uma cita a outra) ou se repetem.
    for (const entry of ranked) {
      if (chosen.length >= input.count) break;
      if (taken.has(entry.normalized) || chosen.some((c) => cluesConflict(c.entry, entry))) continue;
      add(entry);
    }
    // 2ª passada: só se ainda faltarem vagas. Aceitar um conflito é melhor do que reduzir o tamanho das palavras.
    for (const entry of ranked) {
      if (chosen.length >= input.count) break;
      if (!taken.has(entry.normalized)) add(entry);
    }
    return added;
  };

  const exactCount = take(input.length, false);
  const reducedCount = chosen.length < input.count ? take(input.length - 1, true) : 0;

  const notes: string[] = [];
  if (reducedCount > 0) {
    notes.push(
      `${reducedCount} palavra(s) com ${input.length - 1} letras: as palavras de ${input.length} letras das três categorias se esgotaram e a última célula dessas linhas ficou bloqueada.`,
    );
  }
  if (chosen.length < input.count) {
    notes.push(`Conteúdo insuficiente no banco: foram encontradas ${chosen.length} de ${input.count} palavras pedidas.`);
  }

  const composition: Record<CategoryId, number> = { biblicas: 0, animais: 0, plantas_natureza: 0 };
  for (const w of chosen) composition[w.entry.category]++;

  return { words: chosen, notes, exactCount, reducedCount, composition };
}
