/** Os 66 livros do cânon protestante (nomes em português) + variações usuais. */
export const CANON_BOOKS = [
  'Gênesis', 'Êxodo', 'Levítico', 'Números', 'Deuteronômio', 'Josué', 'Juízes', 'Rute',
  '1 Samuel', '2 Samuel', '1 Reis', '2 Reis', '1 Crônicas', '2 Crônicas', 'Esdras', 'Neemias', 'Ester',
  'Jó', 'Salmos', 'Provérbios', 'Eclesiastes', 'Cantares', 'Isaías', 'Jeremias', 'Lamentações', 'Ezequiel',
  'Daniel', 'Oseias', 'Joel', 'Amós', 'Obadias', 'Jonas', 'Miqueias', 'Naum', 'Habacuque', 'Sofonias',
  'Ageu', 'Zacarias', 'Malaquias',
  'Mateus', 'Marcos', 'Lucas', 'João', 'Atos', 'Romanos', '1 Coríntios', '2 Coríntios', 'Gálatas', 'Efésios',
  'Filipenses', 'Colossenses', '1 Tessalonicenses', '2 Tessalonicenses', '1 Timóteo', '2 Timóteo', 'Tito',
  'Filemom', 'Hebreus', 'Tiago', '1 Pedro', '2 Pedro', '1 João', '2 João', '3 João', 'Judas', 'Apocalipse',
] as const;

const ALIASES = ['Salmo', 'Cântico dos Cânticos', 'Cantares de Salomão', 'Atos dos Apóstolos', 'Oséias'];

/** Livros apócrifos/deuterocanônicos — proibidos. */
export const APOCRYPHA = ['Tobias', 'Judite', 'Sabedoria', 'Eclesiástico', 'Sirácida', 'Baruque', '1 Macabeus', '2 Macabeus', 'Macabeus'];

const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const KNOWN = [...CANON_BOOKS, ...ALIASES].map(fold).sort((a, b) => b.length - a.length);
const BAD = APOCRYPHA.map(fold);

function startsWithName(folded: string, name: string): boolean {
  return folded.startsWith(name) && (folded.length === name.length || /[\s\d.,:–-]/.test(folded[name.length]));
}

export interface ReferenceCheck {
  ok: boolean;
  problem?: string;
}

/** Cada trecho da referência (separados por ; ou /) deve começar com um dos 66 livros. */
export function checkBiblicalReference(reference: string): ReferenceCheck {
  const segments = reference.split(/[;/]/).map((s) => fold(s)).filter(Boolean);
  if (segments.length === 0) return { ok: false, problem: 'referência vazia' };
  for (const seg of segments) {
    if (BAD.some((b) => startsWithName(seg, b))) return { ok: false, problem: `livro apócrifo/deuterocanônico em "${seg}"` };
    if (!KNOWN.some((k) => startsWithName(seg, k))) return { ok: false, problem: `livro não reconhecido do cânon protestante em "${seg}"` };
    if (!/\d/.test(seg.replace(/^[123]\s/, ''))) return { ok: false, problem: `faltou o capítulo em "${seg}"` };
  }
  return { ok: true };
}
