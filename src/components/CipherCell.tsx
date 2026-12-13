import type { ChangeEvent, KeyboardEvent } from 'react';
import { symbolById } from '../lib/cipher.ts';
import type { CellInfo } from '../lib/layout.ts';
import { Glyph } from './Glyph.tsx';

interface CipherCellProps {
  cell: CellInfo;
  value: string;
  linked: boolean;
  label: string;
  onFocusSymbol(symbolId: string | null): void;
  onEnter(cell: CellInfo, raw: string): void;
  onErase(cell: CellInfo, backspaceOnEmpty: boolean): void;
  onMove(cell: CellInfo, delta: number): void;
}

/** Uma célula: símbolo criptográfico + campo para a letra descoberta. */
export function CipherCell({ cell, value, linked, label, onFocusSymbol, onEnter, onErase, onMove }: CipherCellProps) {
  const symbolLabel = symbolById(cell.symbolId)?.label ?? 'símbolo';

  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const chars = Array.from(e.target.value);
    const last = chars[chars.length - 1] ?? '';
    if (last === '') onErase(cell, false);
    else onEnter(cell, last);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault();
        onMove(cell, -1);
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault();
        onMove(cell, 1);
        break;
      case 'Backspace':
        e.preventDefault();
        onErase(cell, value === '');
        break;
      case 'Delete':
        e.preventDefault();
        onErase(cell, false);
        break;
      default:
        break;
    }
  };

  return (
    <div className={linked ? 'cell is-linked' : 'cell'} data-symbol={cell.symbolId}>
      <Glyph id={cell.symbolId} className="cell-glyph" />
      <input
        className="cell-input"
        type="text"
        value={value}
        data-pos={cell.pos}
        aria-label={`${label} — símbolo ${symbolLabel}`}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        onFocus={(e) => {
          onFocusSymbol(cell.symbolId);
          e.currentTarget.select();
        }}
        onBlur={() => onFocusSymbol(null)}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}

/** Célula cinza-escura das palavras reduzidas: sem símbolo e sem resposta possível. */
export function BlockCell() {
  return (
    <div className="cell cell-block" aria-hidden="true" data-block="true">
      <svg viewBox="0 0 10 17" preserveAspectRatio="none" focusable="false">
        <rect width="10" height="17" />
      </svg>
    </div>
  );
}
