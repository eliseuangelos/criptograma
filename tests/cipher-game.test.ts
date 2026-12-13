import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET, SYMBOLS, createCipherKey } from '../src/lib/cipher.ts';
import { buildLayout } from '../src/lib/layout.ts';
import { clearGuess, findNextEmpty, isSolved, progressOf, setGuess } from '../src/lib/game.ts';
import { generatePuzzle } from '../src/lib/generator.ts';
import { createSeededRng } from '../src/lib/random.ts';
import { makeBank, makeEntry, puzzleFrom, synthetic } from './helpers.ts';
import type { Guesses } from '../src/types.ts';

test('há 26 símbolos distintos (ids e desenhos) e a chave é bijetora em qualquer sorteio', () => {
  assert.equal(SYMBOLS.length, 26);
  assert.equal(new Set(SYMBOLS.map((s) => s.id)).size, 26);
  assert.equal(new Set(SYMBOLS.map((s) => JSON.stringify(s.parts))).size, 26);
  for (let seed = 1; seed <= 50; seed++) {
    const key = createCipherKey(createSeededRng(seed));
    assert.deepEqual(Object.keys(key).sort(), ALPHABET.split(''));
    assert.equal(new Set(Object.values(key)).size, 26);
  }
});

test('a substituição é aleatória a cada passatempo', () => {
  const keys = new Set<string>();
  for (let seed = 1; seed <= 30; seed++) keys.add(JSON.stringify(createCipherKey(createSeededRng(seed * 31))));
  assert.ok(keys.size >= 29);
});

test('consistência: a mesma letra recebe SEMPRE o mesmo símbolo (mensagem + todas as palavras)', () => {
  const words = [makeEntry('Adao', 'biblicas'), makeEntry('Abel', 'biblicas'), makeEntry('Sara', 'biblicas'), makeEntry('Noemi', 'biblicas')];
  const puzzle = puzzleFrom(words, 'A paz, Senhor! É Fé-Esperança.', 5, 11);
  const layout = buildLayout(puzzle);
  const symbolOfLetter = new Map<string, string>();
  const letterOfSymbol = new Map<string, string>();
  for (const cell of layout.flat) {
    assert.equal(cell.symbolId, puzzle.key[cell.letter]);
    assert.equal(symbolOfLetter.get(cell.letter) ?? cell.symbolId, cell.symbolId, `letra ${cell.letter} com dois símbolos`);
    assert.equal(letterOfSymbol.get(cell.symbolId) ?? cell.letter, cell.letter, `símbolo ${cell.symbolId} com duas letras`);
    symbolOfLetter.set(cell.letter, cell.symbolId);
    letterOfSymbol.set(cell.symbolId, cell.letter);
  }
  // a letra A aparece na mensagem e nas palavras com o mesmo símbolo
  const aSymbol = puzzle.key['A'];
  const inMessage = layout.message.flat().some((p) => p.kind === 'cell' && p.symbolId === aSymbol);
  const inRows = layout.rows.some((r) => r.cells.some((c) => c.kind === 'cell' && c.symbolId === aSymbol));
  assert.ok(inMessage && inRows);
});

test('mensagem: só letras são cifradas; espaços, pontuação e acentos são tratados corretamente', () => {
  const puzzle = puzzleFrom([makeEntry('Adao', 'biblicas')], 'É Fé, 2 vezes!', 5, 3);
  const { message } = buildLayout(puzzle);
  assert.equal(message.length, 4); // "É" "Fé," "2" "vezes!"
  const flat = message.flat();
  assert.deepEqual(flat.filter((p) => p.kind === 'text').map((p) => (p as { text: string }).text), [',', '2', '!']);
  const first = message[0][0];
  assert.ok(first.kind === 'cell' && first.letter === 'E' && first.display === 'É');
  assert.equal((message[1][0] as { symbolId: string }).symbolId, puzzle.key['F']);
});

test('palavra reduzida: a última célula da linha é bloqueada (sem símbolo e sem resposta)', () => {
  const normal = makeEntry('Moises', 'biblicas'); // 6
  const small = makeEntry('Davi', 'biblicas'); // 4
  const small5 = makeEntry('Jonas', 'biblicas'); // 5
  const puzzle = puzzleFrom([normal, small5], '', 6, 5, [small5.id]);
  const layout = buildLayout(puzzle);
  assert.equal(layout.rows[0].cells.length, 6);
  assert.ok(layout.rows[0].cells.every((c) => c.kind === 'cell'));
  assert.equal(layout.rows[1].cells.length, 6);
  assert.equal(layout.rows[1].cells[5].kind, 'block');
  assert.equal(layout.rows[1].cells.filter((c) => c.kind === 'cell').length, 5);
  // as células bloqueadas não entram na lista navegável/respondível
  assert.equal(layout.flat.length, 6 + 5);
  void small;
});

test('geração completa em 5, 6, 7 e 8 letras produz linhas do tamanho certo', () => {
  for (const len of [5, 6, 7, 8] as const) {
    const bank = makeBank([...synthetic('B', len, 12, 'biblicas'), ...synthetic('C', len, 6, 'animais'), ...synthetic('D', len, 6, 'plantas_natureza'), ...synthetic('R', len - 1, 5, 'biblicas')]);
    const res = generatePuzzle({ length: len, count: 10, message: 'Louvai ao Senhor', themeMode: 'auto' }, bank, [], new Map(), createSeededRng(len));
    assert.ok(res.ok);
    if (!res.ok) return;
    assert.equal(res.puzzle.words.length, 10);
    const layout = buildLayout(res.puzzle);
    assert.ok(layout.rows.every((r) => r.cells.length === len));
    assert.equal(Object.keys(res.puzzle.key).length, 26);
  }
});

test('o gerador falha com clareza quando não há nenhuma palavra utilizável', () => {
  const res = generatePuzzle({ length: 7, count: 5, message: '', themeMode: 'auto' }, {}, [], new Map(), createSeededRng(1));
  assert.equal(res.ok, false);
});

test('preenchimento global: uma resposta vale para todas as células com o mesmo símbolo', () => {
  const puzzle = puzzleFrom([makeEntry('Adao', 'biblicas'), makeEntry('Sara', 'biblicas')], 'Amar', 4, 9);
  const layout = buildLayout(puzzle);
  const aSym = puzzle.key['A'];
  const r = setGuess({}, aSym, 'a');
  assert.ok(r.ok);
  if (!r.ok) return;
  const cellsWithA = layout.flat.filter((c) => c.symbolId === aSym);
  assert.ok(cellsWithA.length >= 5);
  assert.ok(cellsWithA.every((c) => r.guesses[c.symbolId] === 'A')); // a UI lê guesses[símbolo]
  const message = layout.message.flat().filter((p) => p.kind === 'cell' && p.symbolId === aSym);
  const words = layout.rows.flatMap((row) => row.cells).filter((c) => c.kind === 'cell' && c.symbolId === aSym);
  assert.ok(message.length > 0 && words.length > 0);
});

test('conflito: a mesma letra não pode ficar em dois símbolos; o estado anterior é mantido', () => {
  const g1: Guesses = { 'circulo': 'B' };
  const r = setGuess(g1, 'xis', 'b');
  assert.equal(r.ok, false);
  assert.ok(!r.ok && r.reason === 'conflict' && r.otherSymbolId === 'circulo');
  assert.deepEqual(g1, { circulo: 'B' });
  // reatribuir a mesma letra ao mesmo símbolo é permitido
  const same = setGuess(g1, 'circulo', 'B');
  assert.ok(same.ok && same.guesses === g1);
  // entradas inválidas são rejeitadas
  for (const bad of ['', '1', '!', ' ']) assert.ok(!setGuess({}, 'xis', bad).ok);
});

test('alterar, apagar e limpar respostas', () => {
  let g: Guesses = {};
  const a = setGuess(g, 'mais', 'c'); assert.ok(a.ok); if (a.ok) g = a.guesses;
  const b = setGuess(g, 'mais', 'd'); assert.ok(b.ok); if (b.ok) g = b.guesses; // alterar
  assert.equal(g['mais'], 'D');
  g = clearGuess(g, 'mais'); // apagar
  assert.deepEqual(g, {});
  assert.equal(clearGuess(g, 'xis'), g);
});

test('progresso e conclusão: só conclui com todas as letras corretas; não revela erros', () => {
  const puzzle = puzzleFrom([makeEntry('Adao', 'biblicas')], 'Ave', 4, 2);
  const layout = buildLayout(puzzle);
  assert.deepEqual(progressOf({}, layout.usedSymbols), { filled: 0, total: layout.usedSymbols.length });
  const correct: Guesses = { ...layout.letterBySymbol };
  assert.ok(isSolved(correct, layout.letterBySymbol));
  const wrong: Guesses = { ...correct, [layout.usedSymbols[0]]: 'Z' };
  assert.equal(isSolved(wrong, layout.letterBySymbol), false);
  assert.equal(progressOf(wrong, layout.usedSymbols).filled, layout.usedSymbols.length); // preenchido ≠ correto
  const partial = { ...correct };
  delete partial[layout.usedSymbols[0]];
  assert.equal(isSolved(partial, layout.letterBySymbol), false);
});

test('navegação: próxima célula vazia, com volta ao início', () => {
  const puzzle = puzzleFrom([makeEntry('Abel', 'biblicas')], 'Eva', 4, 4);
  const { flat } = buildLayout(puzzle);
  assert.equal(findNextEmpty(flat, 0, {}), 1);
  const all: Guesses = {};
  for (const c of flat) all[c.symbolId] = c.letter;
  assert.equal(findNextEmpty(flat, 0, all), null);
  const gaps = { ...all };
  delete gaps[flat[0].symbolId];
  const target = flat.find((c, i) => i > 0 && c.symbolId !== flat[0].symbolId);
  assert.ok(target);
  assert.equal(findNextEmpty(flat, flat.length - 1, gaps), flat.findIndex((c) => !gaps[c.symbolId]));
});
