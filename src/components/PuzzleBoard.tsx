import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { clearGuess, findNextEmpty, setGuess } from '../lib/game.ts';
import type { CellInfo, Layout } from '../lib/layout.ts';
import type { Guesses } from '../types.ts';
import { BlockCell, CipherCell } from './CipherCell.tsx';

interface PuzzleBoardProps {
  layout: Layout;
  guesses: Guesses;
  onGuessesChange(next: Guesses): void;
  onNotice(message: string): void;
}

/** Mensagem em destaque + palavras com dicas. Toda a lógica de resposta passa por lib/game.ts. */
export function PuzzleBoard({ layout, guesses, onGuessesChange, onNotice }: PuzzleBoardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null);

  const focusPos = (pos: number): void => {
    const el = rootRef.current?.querySelector<HTMLInputElement>(`input[data-pos="${pos}"]`);
    if (el) el.focus();
  };

  const handleEnter = (cell: CellInfo, raw: string): void => {
    const result = setGuess(guesses, cell.symbolId, raw);
    if (!result.ok) {
      if (result.reason === 'conflict') {
        onNotice(`A letra ${result.letter} já está ligada a outro símbolo. Apague-a lá antes de usá-la aqui.`);
      }
      return; // estado anterior mantido
    }
    onGuessesChange(result.guesses);
    const next = findNextEmpty(layout.flat, cell.pos, result.guesses);
    if (next !== null) focusPos(next);
  };

  const handleErase = (cell: CellInfo, backspaceOnEmpty: boolean): void => {
    if (backspaceOnEmpty) {
      if (cell.pos > 0) focusPos(cell.pos - 1);
      return;
    }
    onGuessesChange(clearGuess(guesses, cell.symbolId));
  };

  const handleMove = (cell: CellInfo, delta: number): void => {
    const n = layout.flat.length;
    focusPos((cell.pos + delta + n) % n);
  };

  const renderCell = (cell: CellInfo, label: string) => (
    <CipherCell
      key={cell.pos}
      cell={cell}
      value={guesses[cell.symbolId] ?? ''}
      linked={activeSymbol === cell.symbolId}
      label={label}
      onFocusSymbol={setActiveSymbol}
      onEnter={handleEnter}
      onErase={handleErase}
      onMove={handleMove}
    />
  );

  return (
    <div className="board" ref={rootRef}>
      {layout.message.length > 0 && (
        <section className="message" aria-label="Mensagem em destaque">
          <h2 className="section-title">Mensagem</h2>
          <div className="msg-flow">
            {layout.message.map((group, gi) => (
              <div className="msg-group" key={gi}>
                {group.map((piece, pi) =>
                  piece.kind === 'cell' ? (
                    renderCell(piece, `Mensagem, letra ${piece.pos + 1}`)
                  ) : (
                    <span className="punct" key={`p${gi}-${pi}`}>
                      {piece.text}
                    </span>
                  ),
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Palavras e dicas">
        <h2 className="section-title">Palavras</h2>
        <ul className="words">
          {layout.rows.map((row) => (
            <li className="word" key={row.entry.id} data-word={row.number}>
              <span className="word-no" aria-hidden="true">
                {row.number}
              </span>
              <div className="word-cells" style={{ '--cols': row.cells.length } as CSSProperties}>
                {row.cells.map((cell, ci) =>
                  cell.kind === 'block' ? <BlockCell key={`b${ci}`} /> : renderCell(cell, `Palavra ${row.number}, letra ${ci + 1}`),
                )}
              </div>
              <p className="word-clue">
                <span className="visually-hidden">Dica da palavra {row.number}: </span>
                {row.entry.clue}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
