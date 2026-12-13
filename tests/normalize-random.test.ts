import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeKeyword, normalizeWord, toCipherLetter } from '../src/lib/normalize.ts';
import { createSecureRng, createSeededRng, shuffle } from '../src/lib/random.ts';

test('normalizeWord remove acentos, cedilha, hífen e espaços', () => {
  assert.equal(normalizeWord('Jerusalém'), 'JERUSALEM');
  assert.equal(normalizeWord('Açaí'), 'ACAI');
  assert.equal(normalizeWord('Cão'), 'CAO');
  assert.equal(normalizeWord('arco-íris'), 'ARCOIRIS');
});

test('toCipherLetter aceita letras com acento e preserva o restante', () => {
  assert.equal(toCipherLetter('é'), 'E');
  assert.equal(toCipherLetter('Ç'), 'C');
  for (const ch of [' ', ',', '.', '!', '-', '7', '“', 'ß']) assert.equal(toCipherLetter(ch), null, `"${ch}" não é letra de cifra`);
});

test('normalizeKeyword gera tags minúsculas sem acento', () => {
  assert.equal(normalizeKeyword('Êxodo!'), 'exodo');
});

test('Fisher–Yates devolve uma permutação e não altera a entrada', () => {
  const input = Array.from({ length: 50 }, (_, i) => i);
  const copy = input.slice();
  const out = shuffle(input, createSeededRng(7));
  assert.deepEqual(input, copy);
  assert.deepEqual(out.slice().sort((a, b) => a - b), input);
  assert.notDeepEqual(out, input);
});

test('Fisher–Yates é uniforme: as 24 permutações de 4 itens aparecem de forma equilibrada', () => {
  const rng = createSeededRng(2024);
  const counts = new Map<string, number>();
  const N = 24000;
  for (let i = 0; i < N; i++) {
    const k = shuffle([1, 2, 3, 4], rng).join('');
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  assert.equal(counts.size, 24);
  for (const c of counts.values()) assert.ok(c > 850 && c < 1150, `contagem fora do esperado: ${c}`);
});

test('RNG seguro respeita o intervalo e cobre todos os valores', () => {
  const rng = createSecureRng();
  const seen = new Set<number>();
  for (let i = 0; i < 2000; i++) {
    const v = rng.int(7);
    assert.ok(Number.isInteger(v) && v >= 0 && v < 7);
    seen.add(v);
  }
  assert.equal(seen.size, 7);
  assert.throws(() => rng.int(0));
});
