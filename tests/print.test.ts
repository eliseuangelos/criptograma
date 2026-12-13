import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Verificação estática do CSS de impressão (a verificação visual em A4 é feita no navegador — ver README).
const css = readFileSync(new URL('../src/print/print.css', import.meta.url), 'utf8');

test('CSS de impressão: A4, fundo branco, texto preto e sem quebrar palavras entre páginas', () => {
  assert.match(css, /@page\s*{[^}]*size:\s*A4/);
  assert.match(css, /@media print/);
  assert.match(css, /break-inside:\s*avoid/);
  assert.match(css, /\.screen-only\s*{[^}]*display:\s*none/);
  assert.match(css, /background:\s*#fff/);
  assert.match(css, /color:\s*#000/);
});

test('CSS de impressão: gabarito em página separada e células bloqueadas preservadas', () => {
  assert.match(css, /\.ps-key\s*{[^}]*break-before:\s*page/);
  assert.match(css, /print-color-adjust:\s*exact/);
});

test('o gabarito só existe no DOM de impressão quando solicitado (componente)', () => {
  const src = readFileSync(new URL('../src/print/PrintSheet.tsx', import.meta.url), 'utf8');
  assert.match(src, /includeKey\s*&&/);
});
