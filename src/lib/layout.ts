import type { Puzzle, WordEntry } from '../types.ts';
import { toCipherLetter } from './normalize.ts';

export interface CellInfo {
  kind: 'cell';
  /** posição sequencial (mensagem primeiro, depois as palavras). Usada na navegação por teclado. */
  pos: number;
  letter: string;
  symbolId: string;
  /** caractere original (com acento) — usado no gabarito. */
  display: string;
}
export interface BlockInfo {
  kind: 'block';
}
export interface TextPiece {
  kind: 'text';
  text: string;
}
export type MessagePiece = CellInfo | TextPiece;

export interface RowLayout {
  number: number;
  entry: WordEntry;
  padded: boolean;
  cells: (CellInfo | BlockInfo)[];
}

export interface Layout {
  /** grupos separados por espaço; cada grupo contém células e pontuação. */
  message: MessagePiece[][];
  rows: RowLayout[];
  flat: CellInfo[];
  letterBySymbol: Record<string, string>;
  usedSymbols: string[];
}

/** Aplica a chave do passatempo à mensagem e às palavras — fonte única da substituição. */
export function buildLayout(puzzle: Puzzle): Layout {
  const flat: CellInfo[] = [];
  const letterBySymbol: Record<string, string> = {};
  const usedSymbols: string[] = [];

  const makeCell = (letter: string, display: string): CellInfo => {
    const symbolId = puzzle.key[letter];
    if (!symbolId) throw new Error(`A letra ${letter} não possui símbolo na chave.`);
    if (!(symbolId in letterBySymbol)) {
      letterBySymbol[symbolId] = letter;
      usedSymbols.push(symbolId);
    }
    const cell: CellInfo = { kind: 'cell', pos: flat.length, letter, symbolId, display };
    flat.push(cell);
    return cell;
  };

  const message: MessagePiece[][] = puzzle.message
    .split(/\s+/)
    .filter(Boolean)
    .map((group) =>
      Array.from(group).map((ch): MessagePiece => {
        const letter = toCipherLetter(ch);
        return letter ? makeCell(letter, ch) : { kind: 'text', text: ch };
      }),
    );

  const rows: RowLayout[] = puzzle.words.map((w, i) => {
    const cells: (CellInfo | BlockInfo)[] = Array.from(w.entry.normalized).map((letter, k) => makeCell(letter, w.entry.word[k] ?? letter));
    const blocks = Math.max(0, puzzle.config.length - w.entry.normalized.length);
    for (let b = 0; b < blocks; b++) cells.push({ kind: 'block' });
    return { number: i + 1, entry: w.entry, padded: w.padded, cells };
  });

  return { message, rows, flat, letterBySymbol, usedSymbols };
}
