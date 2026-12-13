import { symbolById } from '../lib/cipher.ts';

interface GlyphProps {
  id: string;
  className?: string;
}

/** Desenha um dos 26 símbolos em SVG (monocromático: usa a cor do texto, então imprime em preto). */
export function Glyph({ id, className }: GlyphProps) {
  const def = symbolById(id);
  if (!def) return null;
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {def.parts.map((part, i) => (
        <path key={i} d={part.d} className={part.solid ? 'g-solid' : 'g-line'} />
      ))}
    </svg>
  );
}
