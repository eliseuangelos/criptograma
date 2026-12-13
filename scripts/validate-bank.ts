/**
 * Validador do banco de palavras. Uso: `npm run validate`
 *  - erros estruturais (duplicatas, tamanho, categoria, dica, referência...) => exit 1
 *  - cota mínima de 500 palavras por tamanho (5, 6, 7 e 8 letras) não atingida => exit 1 (interrompe a compilação)
 * Em modo parcial (`--allow-partial` ou ALLOW_PARTIAL_BANK=true) a falta de cota vira apenas um aviso:
 * útil para publicar uma versão de testes enquanto o banco é completado.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUX_SIZE, REQUIRED_SIZES, renderReport, validateBank } from '../src/lib/bank-validation.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const allowPartial = process.argv.includes('--allow-partial') || /^(1|true|sim|yes)$/i.test(process.env.ALLOW_PARTIAL_BANK ?? '');

const files: Record<number, unknown> = {};
for (const size of [AUX_SIZE, ...REQUIRED_SIZES]) {
  try {
    files[size] = JSON.parse(readFileSync(join(ROOT, 'public', 'data', `words-${size}.json`), 'utf8'));
  } catch {
    files[size] = null;
  }
}

const report = validateBank(files);
const markdown = renderReport(report);
console.log(markdown);

mkdirSync(join(ROOT, 'reports'), { recursive: true });
writeFileSync(join(ROOT, 'reports', 'bank-report.md'), markdown);
writeFileSync(join(ROOT, 'reports', 'bank-report.json'), JSON.stringify({ counts: report.counts, shortfalls: report.shortfalls, errors: report.errors }, null, 2) + '\n');

if (report.errors > 0) {
  console.error(`✖ ${report.errors} erro(s) no banco de palavras. Corrija antes de compilar.`);
  process.exit(1);
}
if (report.shortfalls.length > 0) {
  const detail = report.shortfalls.map((s) => `${s.size} letras: ${s.have}/${s.need} (faltam ${s.missing})`).join(' | ');
  if (allowPartial) {
    console.warn(`⚠ MODO PARCIAL: cotas mínimas não atingidas — ${detail}`);
    process.exit(0);
  }
  console.error(`✖ Compilação interrompida: cotas mínimas não atingidas — ${detail}`);
  console.error('  Complete o banco (README, seção "Completar o banco") ou use ALLOW_PARTIAL_BANK=true para uma versão de testes.');
  process.exit(1);
}
console.log('✔ Banco válido: todas as cotas mínimas foram atingidas.');
