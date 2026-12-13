import type { Bank, GeneratorConfig, Puzzle, Rng, ThemeDef } from '../types.ts';
import { createCipherKey } from './cipher.ts';
import type { Usage } from './history.ts';
import { shuffle } from './random.ts';
import { selectWords } from './selection.ts';
import { extractMessageTags } from './themes.ts';

export const MIN_WORDS = 1;
export const MAX_WORDS = 20;
export const MAX_MESSAGE_LENGTH = 120;

/** Padrão: 6 letras, 8 palavras, seleção automática (bíblicas primeiro). */
export const DEFAULT_CONFIG: GeneratorConfig = { length: 6, count: 8, message: '', themeMode: 'auto' };

export function sanitizeConfig(config: GeneratorConfig): GeneratorConfig {
  const count = Number.isFinite(config.count) ? Math.round(config.count) : DEFAULT_CONFIG.count;
  return {
    length: config.length,
    themeMode: config.themeMode,
    count: Math.min(MAX_WORDS, Math.max(MIN_WORDS, count)),
    message: config.message.replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH),
  };
}

export type GenerationResult = { ok: true; puzzle: Puzzle } | { ok: false; reason: string };

export function generatePuzzle(
  config: GeneratorConfig,
  bank: Bank,
  themes: readonly ThemeDef[],
  usage: Usage,
  rng: Rng,
  now: Date = new Date(),
): GenerationResult {
  const cfg = sanitizeConfig(config);
  const messageTags = extractMessageTags(cfg.message, themes);
  const selection = selectWords({
    bank,
    length: cfg.length,
    count: cfg.count,
    themeMode: cfg.themeMode,
    messageTags,
    usage,
    rng,
  });
  if (selection.words.length === 0) {
    return {
      ok: false,
      reason: `Não há palavras no banco com ${cfg.length} ou ${cfg.length - 1} letras. Complete o banco de palavras (veja o README).`,
    };
  }
  const puzzle: Puzzle = {
    id: `${now.getTime().toString(36)}-${rng.int(36 ** 4).toString(36).padStart(4, '0')}`,
    createdAt: now.toISOString(),
    config: cfg,
    message: cfg.message,
    // embaralha a ordem final para as linhas não saírem agrupadas por categoria
    words: shuffle(selection.words, rng),
    key: createCipherKey(rng),
    notes: selection.notes,
  };
  return { ok: true, puzzle };
}
