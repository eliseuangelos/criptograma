import type { GeneratorConfig, Guesses, Puzzle } from '../types.ts';
import { DEFAULT_CONFIG, sanitizeConfig } from './generator.ts';
import { getBrowserStorage } from './history.ts';
import type { StorageLike } from './history.ts';

export const GAME_KEY = 'criptograma:partida:v1';
export const CONFIG_KEY = 'criptograma:config:v1';

export interface SavedGame {
  puzzle: Puzzle;
  guesses: Guesses;
}

function isSavedGame(x: unknown): x is SavedGame {
  if (typeof x !== 'object' || x === null) return false;
  const g = x as { puzzle?: Partial<Puzzle>; guesses?: unknown };
  const p = g.puzzle;
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.id === 'string' &&
    typeof p.message === 'string' &&
    Array.isArray(p.words) &&
    p.words.every((w) => typeof w?.entry?.normalized === 'string') &&
    typeof p.key === 'object' &&
    p.key !== null &&
    Object.keys(p.key).length === 26 &&
    typeof g.guesses === 'object' &&
    g.guesses !== null
  );
}

/** Recupera o progresso do passatempo em andamento (sobrevive a recarregar a página). */
export function loadGame(storage: StorageLike | null = getBrowserStorage()): SavedGame | null {
  try {
    const raw = storage?.getItem(GAME_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    return isSavedGame(data) ? data : null;
  } catch {
    return null;
  }
}

export function saveGame(game: SavedGame | null, storage: StorageLike | null = getBrowserStorage()): void {
  try {
    if (!storage) return;
    if (game) storage.setItem(GAME_KEY, JSON.stringify(game));
    else storage.removeItem(GAME_KEY);
  } catch {
    /* armazenamento cheio ou bloqueado: o jogo segue funcionando em memória */
  }
}

export function loadConfig(storage: StorageLike | null = getBrowserStorage()): GeneratorConfig {
  try {
    const raw = storage?.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const data = JSON.parse(raw) as Partial<GeneratorConfig>;
    const lengths = [5, 6, 7, 8];
    const modes = ['auto', 'biblicas', 'animais', 'plantas_natureza'];
    return sanitizeConfig({
      length: lengths.includes(Number(data.length)) ? (Number(data.length) as GeneratorConfig['length']) : DEFAULT_CONFIG.length,
      count: Number(data.count ?? DEFAULT_CONFIG.count),
      message: typeof data.message === 'string' ? data.message : '',
      themeMode: modes.includes(String(data.themeMode)) ? (data.themeMode as GeneratorConfig['themeMode']) : 'auto',
    });
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: GeneratorConfig, storage: StorageLike | null = getBrowserStorage()): void {
  try {
    storage?.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    /* ignora */
  }
}
