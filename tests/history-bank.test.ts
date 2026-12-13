import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_HISTORY_PUZZLES, buildUsage, clearHistory, emptyHistory, loadHistory, recordPuzzle, saveHistory } from '../src/lib/history.ts';
import type { StorageLike } from '../src/lib/history.ts';
import { generatePuzzle } from '../src/lib/generator.ts';
import { extractMessageTags, themeScore } from '../src/lib/themes.ts';
import { checkBiblicalReference } from '../src/lib/canon.ts';
import { AUX_SIZE, REQUIRED_SIZES, validateBank } from '../src/lib/bank-validation.ts';
import { createSeededRng } from '../src/lib/random.ts';
import { makeBank, makeEntry, synthetic, uniqueCode } from './helpers.ts';
import type { WordEntry } from '../src/types.ts';

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

test('histórico: grava, recupera, limita o tamanho e pode ser limpo', () => {
  const st = fakeStorage();
  let h = loadHistory(st);
  assert.deepEqual(h, emptyHistory());
  h = recordPuzzle(h, ['a', 'b'], new Date(1));
  assert.ok(saveHistory(h, st));
  assert.deepEqual(loadHistory(st).puzzles[0].ids, ['a', 'b']);
  for (let i = 0; i < MAX_HISTORY_PUZZLES + 20; i++) h = recordPuzzle(h, [`w${i}`]);
  assert.equal(h.puzzles.length, MAX_HISTORY_PUZZLES);
  clearHistory(st);
  assert.deepEqual(loadHistory(st), emptyHistory());
});

test('histórico corrompido ou armazenamento indisponível não quebram o jogo', () => {
  const st = fakeStorage();
  st.setItem('criptograma:historico:v1', '{isto não é json');
  assert.deepEqual(loadHistory(st), emptyHistory());
  assert.deepEqual(loadHistory(null), emptyHistory());
  assert.equal(saveHistory(emptyHistory(), null), false);
});

test('prevenção de repetição entre passatempos: nenhuma palavra volta enquanto houver inéditas', () => {
  const entries = [...synthetic('B', 6, 24, 'biblicas'), ...synthetic('C', 6, 12, 'animais')];
  const bank = makeBank(entries);
  const st = fakeStorage();
  const seen = new Set<string>();
  const rng = createSeededRng(99);
  for (let n = 0; n < 4; n++) {
    const usage = buildUsage(loadHistory(st));
    const res = generatePuzzle({ length: 6, count: 8, message: '', themeMode: 'auto' }, bank, [], usage, rng);
    assert.ok(res.ok);
    if (!res.ok) return;
    const ids = res.puzzle.words.map((w) => w.entry.id);
    for (const id of ids) assert.ok(!seen.has(id), `palavra ${id} repetida no passatempo ${n + 1}`);
    ids.forEach((id) => seen.add(id));
    saveHistory(recordPuzzle(loadHistory(st), ids), st);
  }
  assert.equal(seen.size, 32);
  // 5º passatempo: restam 4 inéditas; as demais 4 vêm das mais antigas (1º passatempo)
  const first = loadHistory(st).puzzles[0].ids;
  const res = generatePuzzle({ length: 6, count: 8, message: '', themeMode: 'auto' }, bank, [], buildUsage(loadHistory(st)), rng);
  assert.ok(res.ok);
  if (!res.ok) return;
  const ids = res.puzzle.words.map((w) => w.entry.id);
  const fromFirst = ids.filter((id) => first.includes(id));
  assert.equal(ids.filter((id) => !seen.has(id)).length, 4);
  assert.equal(fromFirst.length, 4);
});

test('tags temáticas: a mensagem aciona temas e relaciona palavras do banco', () => {
  const themes = [{ id: 'pastoreio', keywords: ['pastor', 'rebanho'], tags: ['ovelha', 'cajado'] }];
  const tags = extractMessageTags('O Senhor é o meu Pastor', themes);
  assert.ok(tags.has('pastor') && tags.has('ovelha') && tags.has('cajado') && tags.has('senhor'));
  const plural = extractMessageTags('Os pastores e os rebanhos', themes);
  assert.ok(plural.has('ovelha'));
  const e = makeEntry('Cajado', 'biblicas', { tags: ['pastor'] });
  assert.equal(themeScore(e, tags), 2 + 3);
  assert.equal(themeScore(e, new Set()), 0);
});

test('referências bíblicas: aceita os 66 livros e recusa apócrifos', () => {
  for (const ok of ['Gênesis 6', '1 Samuel 17', 'Cântico dos Cânticos 2', 'Jó 1; Salmos 23', 'João 3:16', 'Apocalipse 21', 'Atos 9']) {
    assert.ok(checkBiblicalReference(ok).ok, ok);
  }
  for (const bad of ['Tobias 5', '1 Macabeus 2', 'Sabedoria 3', 'Gênesis', 'Livro Inventado 3', '']) {
    assert.equal(checkBiblicalReference(bad).ok, false, bad);
  }
});

function validEntry(word: string, over: Partial<WordEntry> = {}): WordEntry {
  return makeEntry(word, 'biblicas', { clue: `Personagem conhecido do Antigo Testamento ${uniqueCode()}.`, tags: ['teste'], ...over });
}
function filesWith(list: WordEntry[]): Record<number, unknown> {
  const files: Record<number, unknown> = {};
  for (const s of [AUX_SIZE, ...REQUIRED_SIZES]) files[s] = list.filter((e) => e.length === s);
  return files;
}

test('validador: aceita registros corretos e conta por tamanho e categoria', () => {
  const r = validateBank(filesWith([validEntry('Davi'), validEntry('Moises'), makeEntry('Zebra', 'animais', { clue: 'Listrada, vive na savana africana.', tags: ['savana'], reference: 'Equus quagga' })]), 1);
  assert.equal(r.errors, 0, JSON.stringify(r.issues));
  assert.equal(r.counts[4].biblicas, 1);
  assert.equal(r.counts[5].animais, 1);
  assert.equal(r.counts[6].total, 1);
});

test('validador: detecta duplicatas, ids repetidos, comprimento, categoria, dica e referência', () => {
  const dupWord = validEntry('Davi', { id: 'bib_x1' });
  const dupWord2 = validEntry('Davi', { id: 'bib_x2' });
  const dupId = validEntry('Jonas', { id: 'bib_x1' });
  const badLen = validEntry('Moises', { length: 5 });
  const badCat = validEntry('Adao', { category: 'esportes' as WordEntry['category'], id: 'x_adao' });
  const noClue = validEntry('Abel', { clue: '', id: 'bib_abel' });
  const spoiler = validEntry('Rute', { clue: 'A moabita chamada Rute, bisavó de Davi.', id: 'bib_rute' });
  const apocrypha = validEntry('Isaque', { reference: 'Tobias 3', id: 'bib_isaque' });
  const r = validateBank(filesWith([dupWord, dupWord2, dupId, badLen, badCat, noClue, spoiler, apocrypha]), 1);
  const text = r.issues.map((i) => i.message).join('\n');
  assert.match(text, /palavra repetida/);
  assert.match(text, /identificador duplicado/);
  assert.match(text, /"length"/);
  assert.match(text, /categoria inválida/);
  assert.match(text, /dica ausente/);
  assert.match(text, /contém a própria resposta/);
  assert.match(text, /referência bíblica inválida/);
});

test('validador: reporta as cotas mínimas não atingidas (a compilação deve parar)', () => {
  const r = validateBank(filesWith([validEntry('Davi'), validEntry('Moises')]));
  assert.equal(r.errors, 0);
  assert.deepEqual(r.shortfalls.map((s) => s.size), [5, 6, 7, 8]);
  assert.equal(r.shortfalls.find((s) => s.size === 6)?.missing, 499);
  const full = validateBank(filesWith(REQUIRED_SIZES.flatMap((s) => synthetic('B', s, 500, 'biblicas').map((e) => ({ ...e, tags: ['teste'], reference: 'Gênesis 1' })))));
  assert.deepEqual(full.shortfalls, []);
});

test('validador: dica idêntica em palavras diferentes é erro (ficaria ambígua no jogo)', () => {
  const same = 'Filho de Jacó, ancestral de uma das tribos.';
  const r = validateBank(filesWith([validEntry('Gade', { clue: same }), validEntry('Aser', { clue: same })]), 1);
  assert.match(r.issues.map((i) => i.message).join('\n'), /dica idêntica/);
});
