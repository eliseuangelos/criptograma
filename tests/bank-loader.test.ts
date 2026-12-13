import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countBank, loadBank, loadThemes } from '../src/lib/bank.ts';

const dataDir = new URL('../public/data/', import.meta.url);

test('carregador usa caminhos RELATIVOS (compatível com usuario.github.io/repositorio/)', async () => {
  const requested: string[] = [];
  const fake = async (url: string) => {
    requested.push(url);
    const file = url.replace(/^\.\/data\//, '');
    return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(new URL(file, dataDir), 'utf8')) as unknown };
  };
  const bank = await loadBank('./', fake);
  assert.deepEqual(requested.sort(), ['./data/words-4.json', './data/words-5.json', './data/words-6.json', './data/words-7.json', './data/words-8.json']);
  assert.ok(requested.every((u) => !u.startsWith('/')));
  for (const len of [4, 5, 6, 7, 8]) assert.ok(bank[len].length > 0 && bank[len].every((w) => w.normalized.length === len));
  assert.equal(Object.keys(countBank(bank)).length, 5);
});

test('carregador informa claramente quando um JSON não é encontrado (404)', async () => {
  const fake404 = async () => ({ ok: false, status: 404, json: async () => ({}) as unknown });
  await assert.rejects(() => loadBank('./', fake404), /HTTP 404/);
  assert.deepEqual(await loadThemes('./', fake404), []); // temas são opcionais
});
