import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUX_SIZE, REQUIRED_SIZES, validateBank } from '../src/lib/bank-validation.ts';
import { cluesConflict } from '../src/lib/clues.ts';
import { generatePuzzle } from '../src/lib/generator.ts';
import { buildUsage, emptyHistory, recordPuzzle } from '../src/lib/history.ts';
import { createSeededRng } from '../src/lib/random.ts';
import { RECENT_WINDOW } from '../src/lib/selection.ts';
import type { Bank, ThemeDef, WordEntry } from '../src/types.ts';

// Estes testes usam o banco REAL (public/data). Não exigem a cota de 500: isso é papel do validador.
const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'));
const files: Record<number, unknown> = {};
const bank: Bank = {};
for (const size of [AUX_SIZE, ...REQUIRED_SIZES]) {
  files[size] = read(`words-${size}.json`);
  bank[size] = files[size] as WordEntry[];
}
const themes = read('themes.json') as ThemeDef[];

test('banco real: sem erros estruturais (duplicatas, tamanho, categoria, dica, cânon bíblico, dicas idênticas)', () => {
  const report = validateBank(files);
  assert.equal(report.errors, 0, report.issues.slice(0, 5).map((i) => `${i.id}: ${i.message}`).join(' | '));
});

test('banco real: 120 passatempos por tamanho sem conflito de dicas, repetições, linhas reduzidas ou incompletos', () => {
  for (const length of REQUIRED_SIZES) {
    if (bank[length].length < 120) continue; // banco parcial: o teste de comportamento precisa de folga
    let history = emptyHistory();
    const rng = createSeededRng(7000 + length);
    const recent: string[][] = [];
    for (let i = 0; i < 120; i++) {
      const message = i % 3 === 0 ? 'O Senhor é o meu pastor' : '';
      const res = generatePuzzle({ length, count: 10, message, themeMode: 'auto' }, bank, themes, buildUsage(history), rng);
      assert.ok(res.ok, 'geração falhou');
      if (!res.ok) return;
      const words = res.puzzle.words;
      assert.equal(words.length, 10, `${length} letras, passatempo ${i}: incompleto`);
      assert.ok(words.every((w) => !w.padded), `${length} letras: não deveria reduzir o tamanho`);
      assert.equal(new Set(words.map((w) => w.entry.normalized)).size, 10, 'palavra repetida no mesmo passatempo');
      for (let a = 0; a < words.length; a++) {
        for (let b = a + 1; b < words.length; b++) {
          assert.ok(!cluesConflict(words[a].entry, words[b].entry), `${words[a].entry.word} e ${words[b].entry.word} se entregam`);
        }
      }
      const ids = words.map((w) => w.entry.id);
      for (const prev of recent.slice(-RECENT_WINDOW)) {
        assert.ok(!ids.some((id) => prev.includes(id)), `${length} letras, passatempo ${i}: repetiu palavra dos últimos ${RECENT_WINDOW}`);
      }
      recent.push(ids);
      history = recordPuzzle(history, ids);
    }
  }
});

test('banco real: a prioridade padrão é bíblicas primeiro (sem mensagem e sem histórico)', () => {
  for (const length of REQUIRED_SIZES) {
    const res = generatePuzzle({ length, count: 12, message: '', themeMode: 'auto' }, bank, themes, new Map(), createSeededRng(length));
    assert.ok(res.ok);
    if (res.ok) assert.ok(res.puzzle.words.every((w) => w.entry.category === 'biblicas'), `${length} letras: veio reserva sem necessidade`);
  }
});
