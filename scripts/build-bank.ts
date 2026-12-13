/**
 * Gera public/data/words-4..8.json a partir dos CSV de data/sources/.
 *
 * Formato (separador ";"; a primeira linha não comentada é o cabeçalho):
 *   #category=biblicas            <- opcional: categoria padrão do arquivo
 *   word;category;subtype;clue;tags;reference;sourceUrl
 * "category" e "sourceUrl" são opcionais. "tags" separadas por vírgula.
 * Para ampliar o banco, basta colocar novos CSV em data/sources/ e rodar `npm run bank:build`.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_IDS } from '../src/types.ts';
import type { CategoryId, WordEntry } from '../src/types.ts';
import { normalizeKeyword, normalizeWord } from '../src/lib/normalize.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC_DIR = join(ROOT, 'data', 'sources');
const OUT_DIR = join(ROOT, 'public', 'data');
const SIZES = [4, 5, 6, 7, 8];
const PREFIX: Record<CategoryId, string> = { biblicas: 'bib', animais: 'ani', plantas_natureza: 'pla' };

const records: WordEntry[] = [];
const problems: string[] = [];
const ignored: string[] = [];

for (const file of readdirSync(SRC_DIR).filter((f) => f.endsWith('.csv')).sort()) {
  const lines = readFileSync(join(SRC_DIR, file), 'utf8').split(/\r?\n/);
  let defaultCategory: string = '';
  let header: string[] | null = null;
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith('#')) {
      const m = /^#\s*category\s*=\s*(\S+)/i.exec(line);
      if (m) defaultCategory = m[1];
      return;
    }
    const cols = line.split(';').map((c) => c.trim());
    if (!header) {
      header = cols.map((c) => c.toLowerCase());
      return;
    }
    const get = (name: string): string => cols[header!.indexOf(name)] ?? '';
    const where = `${file}:${i + 1}`;
    const url = get('sourceurl');
    if (url !== '' && !/^https?:\/\//.test(url)) {
      problems.push(`${where} coluna sourceUrl inválida ("${url.slice(0, 30)}"): há ";" dentro de algum campo? (${cols[0]})`);
      return;
    }
    if (cols.length > header.length) {
      problems.push(`${where} colunas demais (${cols.length} > ${header.length}): há ";" dentro da dica? (${cols[0]})`);
      return;
    }
    const word = get('word');
    const category = (get('category') || defaultCategory) as CategoryId;
    if (!CATEGORY_IDS.includes(category)) {
      problems.push(`${where} categoria inválida "${category}" (${word})`);
      return;
    }
    const normalized = normalizeWord(word);
    if (!SIZES.includes(normalized.length)) {
      ignored.push(`${word} (${normalized.length} letras)`);
      return;
    }
    const tags = [...new Set(get('tags').split(',').map(normalizeKeyword).filter(Boolean))];
    records.push({
      id: `${PREFIX[category]}_${normalized.toLowerCase()}`,
      word: word.toUpperCase(),
      normalized,
      length: normalized.length,
      category,
      subtype: get('subtype'),
      clue: get('clue'),
      tags,
      reference: get('reference'),
      sourceUrl: get('sourceurl'),
    });
  });
}

mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const list = records.filter((r) => r.length === size).sort((a, b) => a.normalized.localeCompare(b.normalized));
  writeFileSync(join(OUT_DIR, `words-${size}.json`), JSON.stringify(list, null, 2) + '\n');
  console.log(`words-${size}.json: ${list.length} registros`);
}
if (ignored.length) console.warn(`⚠ ${ignored.length} palavra(s) fora de 4–8 letras ignorada(s): ${ignored.join(', ')}`);
if (problems.length) {
  console.error(`✖ ${problems.length} linha(s) rejeitada(s):\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
}
