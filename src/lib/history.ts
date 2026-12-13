/** Histórico local de palavras já sorteadas (LocalStorage). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const HISTORY_KEY = 'criptograma:historico:v1';
export const MAX_HISTORY_PUZZLES = 300;

export interface HistoryEntry {
  at: string;
  ids: string[];
}
export interface History {
  version: 1;
  puzzles: HistoryEntry[];
}
export interface UsageInfo {
  /** posição do último passatempo que usou a palavra (maior = mais recente). */
  lastSeq: number;
  count: number;
}
export type Usage = Map<string, UsageInfo>;

export function getBrowserStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // navegação privada / armazenamento bloqueado
  }
}

export function emptyHistory(): History {
  return { version: 1, puzzles: [] };
}

function isHistory(x: unknown): x is History {
  if (typeof x !== 'object' || x === null) return false;
  const h = x as { version?: unknown; puzzles?: unknown };
  return (
    h.version === 1 &&
    Array.isArray(h.puzzles) &&
    h.puzzles.every(
      (p) => typeof p === 'object' && p !== null && Array.isArray((p as HistoryEntry).ids) && (p as HistoryEntry).ids.every((i) => typeof i === 'string'),
    )
  );
}

export function loadHistory(storage: StorageLike | null = getBrowserStorage()): History {
  if (!storage) return emptyHistory();
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return emptyHistory();
    const data: unknown = JSON.parse(raw);
    return isHistory(data) ? data : emptyHistory();
  } catch {
    return emptyHistory();
  }
}

export function saveHistory(history: History, storage: StorageLike | null = getBrowserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(HISTORY_KEY, JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

/** Devolve um novo histórico com o passatempo acrescentado (mantém só os mais recentes). */
export function recordPuzzle(history: History, ids: readonly string[], now: Date = new Date()): History {
  const puzzles = [...history.puzzles, { at: now.toISOString(), ids: [...ids] }];
  return { version: 1, puzzles: puzzles.slice(-MAX_HISTORY_PUZZLES) };
}

export function clearHistory(storage: StorageLike | null = getBrowserStorage()): void {
  try {
    storage?.removeItem(HISTORY_KEY);
  } catch {
    /* ignora */
  }
}

export function buildUsage(history: History): Usage {
  const usage: Usage = new Map();
  history.puzzles.forEach((puzzle, seq) => {
    for (const id of puzzle.ids) {
      const prev = usage.get(id);
      usage.set(id, { lastSeq: seq, count: (prev?.count ?? 0) + 1 });
    }
  });
  return usage;
}
