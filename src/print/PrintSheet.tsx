import { ALPHABET } from '../lib/cipher.ts';
import type { CellInfo, Layout } from '../lib/layout.ts';
import { Glyph } from '../components/Glyph.tsx';
import type { Puzzle } from '../types.ts';

interface PrintSheetProps {
  puzzle: Puzzle;
  layout: Layout;
  /** Gabarito opcional, em página separada. Quando false, NADA do gabarito entra no DOM. */
  includeKey: boolean;
}

function PrintCell({ cell, showLetter }: { cell: CellInfo; showLetter: boolean }) {
  return (
    <span className="pc">
      <Glyph id={cell.symbolId} className="pc-glyph" />
      <span className="pc-box">{showLetter ? cell.letter : ''}</span>
    </span>
  );
}

function PrintBlock() {
  return (
    <span className="pc pc-block" aria-hidden="true">
      <svg viewBox="0 0 10 20" preserveAspectRatio="none" focusable="false">
        <rect width="10" height="20" />
      </svg>
    </span>
  );
}

/** Folha para impressão (A4). Só aparece em @media print; os símbolos e as dicas ficam sempre completos. */
export function PrintSheet({ puzzle, layout, includeKey }: PrintSheetProps) {
  const hasMessage = layout.message.length > 0;
  const renderMessage = (showLetter: boolean) => (
    <div className="ps-msg-flow">
      {layout.message.map((group, gi) => (
        <div className="ps-group" key={gi}>
          {group.map((piece, pi) =>
            piece.kind === 'cell' ? (
              <PrintCell key={pi} cell={piece} showLetter={showLetter} />
            ) : (
              <span className="ps-punct" key={pi}>
                {piece.text}
              </span>
            ),
          )}
        </div>
      ))}
    </div>
  );
  const renderWords = (showLetter: boolean) => (
    <ol className="ps-words">
      {layout.rows.map((row) => (
        <li className="ps-word" key={row.entry.id}>
          <span className="ps-no">{row.number}.</span>
          <span className="ps-cells">
            {row.cells.map((c, i) => (c.kind === 'block' ? <PrintBlock key={i} /> : <PrintCell key={i} cell={c} showLetter={showLetter} />))}
          </span>
          <span className="ps-clue">{showLetter ? <strong className="ps-answer">{row.entry.word}</strong> : row.entry.clue}</span>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="print-only ps" aria-hidden="true">
      <header className="ps-header">
        <h1 className="ps-title">Criptograma</h1>
        <p className="ps-sub">Desafio de palavras</p>
      </header>
      {hasMessage && <section className="ps-message">{renderMessage(false)}</section>}
      {renderWords(false)}
      <p className="ps-foot">Cada símbolo representa sempre a mesma letra, em todas as palavras e na mensagem.</p>

      {includeKey && (
        <section className="ps-key">
          <header className="ps-header">
            <h1 className="ps-title">Gabarito</h1>
            <p className="ps-sub">Respostas deste criptograma</p>
          </header>
          {hasMessage && (
            <section className="ps-message">
              {renderMessage(true)}
              <p className="ps-solution">{puzzle.message}</p>
            </section>
          )}
          {renderWords(true)}
          <h2 className="ps-legend-title">Alfabeto do criptograma</h2>
          <div className="ps-legend">
            {ALPHABET.split('')
              .filter((letter) => puzzle.key[letter] && layout.letterBySymbol[puzzle.key[letter]] === letter)
              .map((letter) => (
                <span className="ps-legend-item" key={letter}>
                  <Glyph id={puzzle.key[letter]} className="ps-legend-glyph" />
                  <span>{letter}</span>
                </span>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
