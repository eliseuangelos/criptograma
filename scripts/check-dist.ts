/** Verifica o resultado de `vite build` para publicação em usuario.github.io/repositorio/. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const problems: string[] = [];

if (!existsSync(join(dist, 'index.html'))) {
  problems.push('dist/index.html não existe (rode `vite build`).');
} else {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
    problems.push(`caminho absoluto no index.html: ${m[1]} (quebra em subdiretórios do GitHub Pages)`);
  }
  if (!/(?:src|href)="\.\/assets\//.test(html)) problems.push('index.html não referencia ./assets/ com caminho relativo.');
}
for (const size of [4, 5, 6, 7, 8]) {
  const file = join(dist, 'data', `words-${size}.json`);
  try {
    if (!Array.isArray(JSON.parse(readFileSync(file, 'utf8')))) problems.push(`${file} não é uma lista`);
  } catch {
    problems.push(`dist/data/words-${size}.json ausente ou inválido`);
  }
}
if (problems.length) {
  console.error(`✖ Verificação do dist falhou:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log('✔ dist/ pronto para o GitHub Pages (caminhos relativos e JSON do banco presentes).');
