import type { ThemeDef, WordEntry } from '../types.ts';
import { normalizeKeyword } from './normalize.ts';

/**
 * Converte a mensagem em um conjunto de tags temáticas:
 *  - cada palavra da mensagem (singular/plural) vira uma tag;
 *  - se a palavra for palavra-chave de um tema (themes.json), todas as tags do tema entram.
 */
export function extractMessageTags(message: string, themes: readonly ThemeDef[]): Set<string> {
  const tags = new Set<string>();
  const tokens = message
    .split(/[^\p{L}\p{N}]+/u)
    .map(normalizeKeyword)
    .filter((t) => t.length >= 2);
  for (const token of tokens) {
    const forms = new Set<string>([token]);
    if (token.length > 3 && token.endsWith('s')) forms.add(token.slice(0, -1));
    if (token.length > 4 && token.endsWith('es')) forms.add(token.slice(0, -2));
    for (const form of forms) {
      tags.add(form);
      for (const theme of themes) {
        if (theme.keywords.some((k) => normalizeKeyword(k) === form)) {
          for (const t of theme.tags) tags.add(normalizeKeyword(t));
        }
      }
    }
  }
  return tags;
}

/** Pontuação de afinidade entre uma palavra do banco e as tags da mensagem. */
export function themeScore(entry: WordEntry, tags: ReadonlySet<string>): number {
  if (tags.size === 0) return 0;
  let score = 0;
  for (const t of entry.tags) if (tags.has(t)) score += 2;
  if (tags.has(entry.normalized.toLowerCase())) score += 3;
  return score;
}
