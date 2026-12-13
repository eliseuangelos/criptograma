import { CATEGORY_IDS } from '../types.ts';
import type { CategoryId } from '../types.ts';
import { checkBiblicalReference } from './canon.ts';
import { normalizeKeyword, normalizeWord } from './normalize.ts';

export const REQUIRED_SIZES = [5, 6, 7, 8] as const;
export const AUX_SIZE = 4;
export const MIN_PER_SIZE = 500;

export interface Issue {
  level: 'error' | 'warning';
  size: number;
  id: string;
  message: string;
}
export interface SizeCounts {
  total: number;
  biblicas: number;
  animais: number;
  plantas_natureza: number;
}
export interface Shortfall {
  size: number;
  have: number;
  need: number;
  missing: number;
}
export interface BankReport {
  counts: Record<number, SizeCounts>;
  issues: Issue[];
  shortfalls: Shortfall[];
  totalWords: number;
  errors: number;
}

const isNonEmptyString = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/**
 * Valida o banco inteiro. `files` associa o tamanho (4–8) ao conteúdo (já convertido de JSON).
 * Estrutura, duplicatas, categorias, comprimento, dicas e referências bíblicas geram ERROS;
 * a quantidade mínima por tamanho é reportada em `shortfalls`.
 */
export function validateBank(files: Record<number, unknown>, minPerSize: number = MIN_PER_SIZE): BankReport {
  const issues: Issue[] = [];
  const counts: Record<number, SizeCounts> = {};
  const idOwner = new Map<string, string>();
  const wordOwner = new Map<string, string>();
  const clueOwner = new Map<string, string>();
  const push = (level: Issue['level'], size: number, id: string, message: string): void => {
    issues.push({ level, size, id, message });
  };

  for (const size of [AUX_SIZE, ...REQUIRED_SIZES]) {
    counts[size] = { total: 0, biblicas: 0, animais: 0, plantas_natureza: 0 };
    const raw = files[size];
    if (!Array.isArray(raw)) {
      push('error', size, '-', `words-${size}.json ausente ou não é uma lista.`);
      continue;
    }
    raw.forEach((item: unknown, index: number) => {
      const r = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
      const id = isNonEmptyString(r.id) ? r.id : `#${index}`;
      const err = (m: string): void => push('error', size, id, m);

      if (!isNonEmptyString(r.id)) err('sem identificador (id).');
      else if (idOwner.has(r.id)) err(`identificador duplicado (também usado em ${idOwner.get(r.id)}).`);
      else idOwner.set(r.id, `words-${size}.json`);

      if (!isNonEmptyString(r.word)) {
        err('campo "word" ausente.');
        return;
      }
      const normalized = normalizeWord(r.word);
      if (r.word !== r.word.toUpperCase()) err('"word" deve estar em MAIÚSCULAS.');
      if (r.normalized !== normalized) err(`"normalized" deveria ser "${normalized}".`);
      if (!/^[A-Z]+$/.test(normalized)) err('palavra com caracteres inválidos.');
      if (r.length !== normalized.length) err(`"length" (${String(r.length)}) difere do tamanho real (${normalized.length}).`);
      if (normalized.length !== size) err(`a palavra tem ${normalized.length} letras mas está no arquivo de ${size}.`);

      const owner = wordOwner.get(normalized);
      if (owner) err(`palavra repetida após normalização (já existe em ${owner}).`);
      else wordOwner.set(normalized, id);

      const category = r.category as CategoryId;
      if (!CATEGORY_IDS.includes(category)) err(`categoria inválida: ${String(r.category)}.`);
      else {
        counts[size][category]++;
        counts[size].total++;
      }
      if (!isNonEmptyString(r.subtype)) err('"subtype" ausente.');

      if (!isNonEmptyString(r.clue) || r.clue.trim().length < 10) err('dica ausente ou curta demais.');
      else {
        const tokens = r.clue.split(/[^\p{L}]+/u).map(normalizeWord);
        if (tokens.includes(normalized)) err('a dica contém a própria resposta.');
        const clueKey = normalizeWord(r.clue);
        const sameClue = clueOwner.get(clueKey);
        if (sameClue) err(`dica idêntica à de ${sameClue} (ficaria ambígua no passatempo).`);
        else clueOwner.set(clueKey, id);
      }

      if (!Array.isArray(r.tags) || r.tags.length === 0) err('"tags" ausente (mínimo 1).');
      else if (r.tags.some((t) => typeof t !== 'string' || t === '' || normalizeKeyword(t) !== t)) {
        err('"tags" devem ser textos não vazios, minúsculos e sem acentos.');
      }

      if (!isNonEmptyString(r.reference)) err('"reference" ausente.');
      else if (category === 'biblicas') {
        const check = checkBiblicalReference(r.reference);
        if (!check.ok) err(`referência bíblica inválida: ${check.problem}.`);
      }
      if (typeof r.sourceUrl !== 'string') err('"sourceUrl" deve ser texto (pode ser vazio).');
      else if (r.sourceUrl !== '' && !/^https?:\/\//.test(r.sourceUrl)) err('"sourceUrl" deve começar com http(s)://.');
    });
  }

  const shortfalls: Shortfall[] = [];
  for (const size of REQUIRED_SIZES) {
    const have = counts[size].total;
    if (have < minPerSize) shortfalls.push({ size, have, need: minPerSize, missing: minPerSize - have });
  }
  const totalWords = Object.values(counts).reduce((s, c) => s + c.total, 0);
  return { counts, issues, shortfalls, totalWords, errors: issues.filter((i) => i.level === 'error').length };
}

/** Relatório em Markdown (reports/bank-report.md). */
export function renderReport(report: BankReport, minPerSize: number = MIN_PER_SIZE): string {
  const rows = [AUX_SIZE, ...REQUIRED_SIZES].map((size) => {
    const c = report.counts[size];
    const need = size === AUX_SIZE ? 'auxiliar' : String(minPerSize);
    const status = size === AUX_SIZE ? '—' : c.total >= minPerSize ? 'ok' : `faltam ${minPerSize - c.total}`;
    return `| ${size} letras | ${c.biblicas} | ${c.animais} | ${c.plantas_natureza} | **${c.total}** | ${need} | ${status} |`;
  });
  const lines = [
    '# Relatório do banco de palavras',
    '',
    '| Tamanho | Bíblicas | Animais | Plantas e natureza | Total | Meta | Situação |',
    '|---|---:|---:|---:|---:|---:|---|',
    ...rows,
    '',
    `Total geral: **${report.totalWords}** palavras (incluindo o banco auxiliar de 4 letras).`,
    `Erros estruturais: **${report.errors}**.`,
    report.shortfalls.length === 0
      ? 'Todas as cotas mínimas foram atingidas.'
      : `Cotas NÃO atingidas: ${report.shortfalls.map((s) => `${s.size} letras (${s.have}/${s.need})`).join(', ')}.`,
  ];
  if (report.issues.length > 0) {
    lines.push('', '## Problemas encontrados', '', ...report.issues.slice(0, 200).map((i) => `- [${i.level}] words-${i.size}.json · ${i.id}: ${i.message}`));
  }
  return lines.join('\n') + '\n';
}
