import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectWords, categoryOrder } from '../src/lib/selection.ts';
import type { SelectionInput } from '../src/lib/selection.ts';
import { createSeededRng } from '../src/lib/random.ts';
import { makeBank, makeEntry, synthetic } from './helpers.ts';
import type { Usage } from '../src/lib/history.ts';

const base = (over: Partial<SelectionInput>): SelectionInput => ({
  bank: {},
  length: 5,
  count: 3,
  themeMode: 'auto',
  messageTags: new Set<string>(),
  usage: new Map(),
  rng: createSeededRng(1),
  ...over,
});
const cats = (r: ReturnType<typeof selectWords>) => r.words.map((w) => w.entry.category);

test('1ª prioridade: palavras bíblicas do tamanho exato', () => {
  const bank = makeBank([...synthetic('B', 5, 4, 'biblicas'), ...synthetic('C', 5, 4, 'animais'), ...synthetic('D', 5, 4, 'plantas_natureza')]);
  const r = selectWords(base({ bank, count: 4 }));
  assert.equal(r.words.length, 4);
  assert.ok(cats(r).every((c) => c === 'biblicas'));
  assert.ok(r.words.every((w) => !w.padded && w.entry.length === 5));
});

test('2ª prioridade: animais entram como reserva quando faltam bíblicas', () => {
  const bank = makeBank([...synthetic('B', 5, 2, 'biblicas'), ...synthetic('C', 5, 5, 'animais'), ...synthetic('D', 5, 5, 'plantas_natureza')]);
  const r = selectWords(base({ bank, count: 5 }));
  assert.deepEqual(r.composition, { biblicas: 2, animais: 3, plantas_natureza: 0 });
});

test('3ª prioridade: plantas e natureza entram quando bíblicas e animais se esgotam', () => {
  const bank = makeBank([...synthetic('B', 5, 1, 'biblicas'), ...synthetic('C', 5, 2, 'animais'), ...synthetic('D', 5, 6, 'plantas_natureza')]);
  const r = selectWords(base({ bank, count: 6 }));
  assert.deepEqual(r.composition, { biblicas: 1, animais: 2, plantas_natureza: 3 });
  assert.equal(r.reducedCount, 0);
});

test('4ª prioridade: só reduz uma letra depois de esgotar as três categorias do tamanho exato', () => {
  const bank = makeBank([
    ...synthetic('B', 5, 2, 'biblicas'),
    ...synthetic('C', 5, 1, 'animais'),
    ...synthetic('D', 5, 1, 'plantas_natureza'),
    ...synthetic('E', 4, 6, 'biblicas'),
  ]);
  const r = selectWords(base({ bank, count: 6 }));
  assert.equal(r.words.length, 6);
  assert.equal(r.exactCount, 4);
  assert.equal(r.reducedCount, 2);
  const padded = r.words.filter((w) => w.padded);
  assert.equal(padded.length, 2);
  assert.ok(padded.every((w) => w.entry.length === 4));
  assert.ok(r.words.filter((w) => !w.padded).every((w) => w.entry.length === 5));
  assert.ok(r.notes.some((n) => n.includes('última célula')));
});

test('não reduz enquanto ainda houver palavra de tamanho exato disponível', () => {
  const bank = makeBank([...synthetic('B', 6, 3, 'biblicas'), ...synthetic('E', 5, 20, 'biblicas')]);
  const r = selectWords(base({ bank, length: 6, count: 3 }));
  assert.equal(r.reducedCount, 0);
  assert.ok(r.words.every((w) => !w.padded));
});

test('sem palavras no tamanho inferior: não inventa e informa a insuficiência', () => {
  const bank = makeBank(synthetic('B', 5, 3, 'biblicas'));
  const r = selectWords(base({ bank, count: 8 }));
  assert.equal(r.words.length, 3);
  assert.ok(r.notes.some((n) => n.includes('insuficiente')));
});

test('nunca repete palavra no mesmo passatempo, nem entre categorias equivalentes', () => {
  const bank = makeBank([
    makeEntry('Figo', 'biblicas'),
    makeEntry('Figo', 'plantas_natureza', { id: 'pla_figo_dup' }),
    ...synthetic('B', 4, 10, 'biblicas'),
  ]);
  const r = selectWords(base({ bank, length: 4, count: 12 }));
  const norm = r.words.map((w) => w.entry.normalized);
  assert.equal(new Set(norm).size, norm.length);
});

test('histórico: palavras inéditas vêm antes das já usadas', () => {
  const entries = synthetic('B', 5, 10, 'biblicas');
  const used = entries.slice(0, 7);
  const usage: Usage = new Map(used.map((e, i) => [e.id, { lastSeq: i, count: 1 }]));
  for (let seed = 1; seed <= 20; seed++) {
    const r = selectWords(base({ bank: makeBank(entries), count: 3, usage, rng: createSeededRng(seed) }));
    assert.ok(r.words.every((w) => !usage.has(w.entry.id)), 'só deveria usar as 3 inéditas');
  }
});

test('histórico esgotado: retornam primeiro as palavras mais antigas', () => {
  const entries = synthetic('B', 5, 6, 'biblicas');
  const usage: Usage = new Map(entries.map((e, i) => [e.id, { lastSeq: i, count: 1 }])); // entries[0] = mais antiga
  const r = selectWords(base({ bank: makeBank(entries), count: 2, usage }));
  assert.deepEqual(r.words.map((w) => w.entry.id).sort(), [entries[0].id, entries[1].id].sort());
});

test('aleatoriedade: não usa sempre as primeiras palavras do banco', () => {
  const entries = synthetic('B', 5, 60, 'biblicas');
  const firstFive = new Set(entries.slice(0, 5).map((e) => e.id));
  const signatures = new Set<string>();
  let onlyFirstFive = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const r = selectWords(base({ bank: makeBank(entries), count: 5, rng: createSeededRng(seed * 977) }));
    const ids = r.words.map((w) => w.entry.id);
    signatures.add(ids.slice().sort().join('|'));
    if (ids.every((id) => firstFive.has(id))) onlyFirstFive++;
  }
  assert.ok(signatures.size >= 35, `combinações distintas: ${signatures.size}`);
  assert.equal(onlyFirstFive, 0);
});

test('modo automático: palavras relacionadas à mensagem têm prioridade (mesmo de categorias reserva)', () => {
  const rel = makeEntry('Ovelha', 'animais', { tags: ['pastor', 'rebanho'] });
  const bank = makeBank([rel, ...synthetic('B', 6, 10, 'biblicas')]);
  for (let seed = 1; seed <= 10; seed++) {
    const r = selectWords(base({ bank, length: 6, count: 3, messageTags: new Set(['pastor']), rng: createSeededRng(seed) }));
    assert.ok(r.words.some((w) => w.entry.id === rel.id));
  }
});

test('seleção por categoria coloca a escolhida primeiro e as demais como reserva', () => {
  assert.deepEqual(categoryOrder('animais'), ['animais', 'biblicas', 'plantas_natureza']);
  assert.deepEqual(categoryOrder('auto'), ['biblicas', 'animais', 'plantas_natureza']);
  const bank = makeBank([...synthetic('B', 5, 5, 'biblicas'), ...synthetic('C', 5, 2, 'animais')]);
  const r = selectWords(base({ bank, count: 4, themeMode: 'animais' }));
  assert.deepEqual(r.composition, { biblicas: 2, animais: 2, plantas_natureza: 0 });
});

test('modo automático: maior afinidade vem antes da categoria (animal muito relacionado supera bíblica pouco relacionada)', () => {
  const forte = makeEntry('Ovelha', 'animais', { tags: ['pastor', 'rebanho'] });
  const fraca = makeEntry('Golias', 'biblicas', { tags: ['pastor'] });
  const bank = makeBank([fraca, forte, ...synthetic('B', 6, 10, 'biblicas')]);
  const r = selectWords(base({ bank, length: 6, count: 1, messageTags: new Set(['pastor', 'rebanho']), rng: createSeededRng(3) }));
  assert.equal(r.words[0].entry.id, forte.id);
});

test('não junta palavras cujas dicas se entregam (a dica de uma cita a outra)', () => {
  const a = makeEntry('Abcde', 'biblicas', { clue: 'Personagem que cita a palavra Fghij no texto.' });
  const b = makeEntry('Fghij', 'biblicas');
  const bank = makeBank([a, b, ...synthetic('B', 5, 8, 'biblicas')]);
  for (let seed = 1; seed <= 40; seed++) {
    const ids = selectWords(base({ bank, count: 4, rng: createSeededRng(seed) })).words.map((w) => w.entry.id);
    assert.ok(!(ids.includes(a.id) && ids.includes(b.id)), `seed ${seed}: A e B juntas`);
  }
});

test('não junta palavras de dicas idênticas', () => {
  const same = 'Uma das tribos de Israel.';
  const x = makeEntry('Xaaaa', 'biblicas', { clue: same });
  const y = makeEntry('Yaaaa', 'biblicas', { clue: same });
  const bank = makeBank([x, y, ...synthetic('B', 5, 8, 'biblicas')]);
  for (let seed = 1; seed <= 40; seed++) {
    const ids = selectWords(base({ bank, count: 4, rng: createSeededRng(seed) })).words.map((w) => w.entry.id);
    assert.ok(!(ids.includes(x.id) && ids.includes(y.id)), `seed ${seed}: dicas idênticas juntas`);
  }
});

test('se faltarem opções, aceita o conflito em vez de reduzir o tamanho das palavras', () => {
  const a = makeEntry('Abcde', 'biblicas', { clue: 'Personagem que cita a palavra Fghij no texto.' });
  const b = makeEntry('Fghij', 'biblicas');
  const bank = makeBank([a, b, ...synthetic('R', 4, 5, 'biblicas')]);
  const r = selectWords(base({ bank, count: 2 }));
  assert.equal(r.words.length, 2);
  assert.equal(r.reducedCount, 0);
  assert.ok(r.words.every((w) => !w.padded));
});

test('histórico: palavra relacionada ao tema que saiu agora há pouco não volta antes de uma antiga', () => {
  const tema = makeEntry('Tema1', 'biblicas', { tags: ['pastor'] });
  const antiga = makeEntry('Antig', 'biblicas');
  const usage: Usage = new Map([
    [tema.id, { lastSeq: 30, count: 5 }],
    [antiga.id, { lastSeq: 2, count: 1 }],
  ]);
  for (let seed = 1; seed <= 20; seed++) {
    const r = selectWords(base({ bank: makeBank([tema, antiga]), count: 1, usage, messageTags: new Set(['pastor']), rng: createSeededRng(seed) }));
    assert.equal(r.words[0].entry.id, antiga.id);
  }
});

test('histórico: sem alternativa, a palavra recente ainda pode voltar (nunca falta palavra)', () => {
  const tema = makeEntry('Tema1', 'biblicas', { tags: ['pastor'] });
  const usage: Usage = new Map([[tema.id, { lastSeq: 30, count: 5 }]]);
  const r = selectWords(base({ bank: makeBank([tema]), count: 1, usage, messageTags: new Set(['pastor']) }));
  assert.equal(r.words.length, 1);
});
