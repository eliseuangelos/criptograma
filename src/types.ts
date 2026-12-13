/** Categorias permitidas — e únicas — do banco de palavras. */
export const CATEGORY_IDS = ['biblicas', 'animais', 'plantas_natureza'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Prioridade padrão: bíblicas → animais → plantas e natureza. */
export const DEFAULT_CATEGORY_ORDER: readonly CategoryId[] = CATEGORY_IDS;

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  biblicas: 'Bíblicas',
  animais: 'Animais',
  plantas_natureza: 'Plantas e natureza',
};

export type ThemeMode = 'auto' | CategoryId;

export const LENGTH_OPTIONS = [5, 6, 7, 8] as const;
export type LengthOption = (typeof LENGTH_OPTIONS)[number];

/** Banco auxiliar: usado apenas na redução excepcional de 5 para 4 letras. */
export const AUX_LENGTH = 4;

export interface WordEntry {
  id: string;
  word: string;
  normalized: string;
  length: number;
  category: CategoryId;
  subtype: string;
  clue: string;
  tags: string[];
  reference: string;
  sourceUrl: string;
}

/** Palavras do banco agrupadas pela quantidade de letras. */
export type Bank = Record<number, WordEntry[]>;

export interface ThemeDef {
  id: string;
  keywords: string[];
  tags: string[];
}

/** Fonte de números aleatórios injetável (CSPRNG no navegador, semente nos testes). */
export interface Rng {
  int(maxExclusive: number): number;
}

export interface GeneratorConfig {
  length: LengthOption;
  count: number;
  message: string;
  themeMode: ThemeMode;
}

export interface PuzzleWord {
  entry: WordEntry;
  /** true quando a palavra tem uma letra a menos e a última célula é bloqueada. */
  padded: boolean;
}

export interface Puzzle {
  id: string;
  createdAt: string;
  config: GeneratorConfig;
  message: string;
  words: PuzzleWord[];
  /** letra (A–Z) → id do símbolo. Bijetora e única por passatempo. */
  key: Record<string, string>;
  notes: string[];
}

/** Respostas do jogador: id do símbolo → letra (A–Z). */
export type Guesses = Record<string, string>;
