import type { Rng } from '../types.ts';
import { shuffle } from './random.ts';

export interface SymbolPart {
  d: string;
  /** true = preenchido; false = apenas contorno. */
  solid: boolean;
}
export interface SymbolDef {
  id: string;
  label: string;
  parts: readonly SymbolPart[];
}

const CIRCLE = 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z';
const SQUARE = 'M5 5h14v14H5z';
const TRI = 'M12 4L20.5 19.5h-17z';
const TRI_DOWN = 'M12 20L3.5 4.5h17z';
const DIAMOND = 'M12 3L21 12L12 21L3 12z';
const HEXAGON = 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z';
const STAR = 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';
const PENTAGON = 'M12 3.5l8.5 6.2-3.2 10H6.7l-3.2-10z';
const solid = (d: string): SymbolPart => ({ d, solid: true });
const line = (d: string): SymbolPart => ({ d, solid: false });

/** 26 símbolos monocromáticos, desenhados em SVG (impressão idêntica em qualquer dispositivo). */
export const SYMBOLS: readonly SymbolDef[] = [
  { id: 'circulo-cheio', label: 'círculo cheio', parts: [solid(CIRCLE)] },
  { id: 'circulo', label: 'círculo vazado', parts: [line(CIRCLE)] },
  { id: 'circulo-ponto', label: 'círculo com ponto', parts: [line(CIRCLE), solid('M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z')] },
  { id: 'quadrado-cheio', label: 'quadrado cheio', parts: [solid(SQUARE)] },
  { id: 'quadrado', label: 'quadrado vazado', parts: [line(SQUARE)] },
  { id: 'quadrado-centro', label: 'quadrado com quadradinho', parts: [line(SQUARE), solid('M9.5 9.5h5v5h-5z')] },
  { id: 'triangulo-cheio', label: 'triângulo cheio', parts: [solid(TRI)] },
  { id: 'triangulo', label: 'triângulo vazado', parts: [line(TRI)] },
  { id: 'triangulo-invertido-cheio', label: 'triângulo invertido cheio', parts: [solid(TRI_DOWN)] },
  { id: 'triangulo-invertido', label: 'triângulo invertido vazado', parts: [line(TRI_DOWN)] },
  { id: 'losango-cheio', label: 'losango cheio', parts: [solid(DIAMOND)] },
  { id: 'losango', label: 'losango vazado', parts: [line(DIAMOND)] },
  { id: 'hexagono-cheio', label: 'hexágono cheio', parts: [solid(HEXAGON)] },
  { id: 'hexagono', label: 'hexágono vazado', parts: [line(HEXAGON)] },
  { id: 'mais', label: 'sinal de mais', parts: [line('M12 4v16M4 12h16')] },
  { id: 'xis', label: 'xis', parts: [line('M5.5 5.5l13 13M18.5 5.5l-13 13')] },
  { id: 'estrela-cheia', label: 'estrela cheia', parts: [solid(STAR)] },
  { id: 'estrela', label: 'estrela vazada', parts: [line(STAR)] },
  { id: 'circulo-mais', label: 'círculo com mais', parts: [line(CIRCLE), line('M12 8v8M8 12h8')] },
  { id: 'circulo-xis', label: 'círculo com xis', parts: [line(CIRCLE), line('M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6')] },
  { id: 'circulo-barra', label: 'círculo com barra', parts: [line(CIRCLE), line('M7.5 12h9')] },
  { id: 'meio-circulo', label: 'círculo meio preenchido', parts: [line(CIRCLE), solid('M12 4a8 8 0 0 0 0 16z')] },
  { id: 'meio-quadrado', label: 'quadrado meio preenchido', parts: [line(SQUARE), solid('M5 5h7v14H5z')] },
  { id: 'triangulo-linha', label: 'triângulo com linha', parts: [line(TRI), line('M12 4v15.5')] },
  { id: 'tres-barras', label: 'três barras', parts: [line('M5 7h14M5 12h14M5 17h14')] },
  { id: 'pentagono-cheio', label: 'pentágono cheio', parts: [solid(PENTAGON)] },
];

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const BY_ID = new Map(SYMBOLS.map((s) => [s.id, s] as const));
export function symbolById(id: string): SymbolDef | undefined {
  return BY_ID.get(id);
}

/** letra (A–Z) → id do símbolo. */
export type CipherKey = Record<string, string>;

/**
 * Substituição monoalfabética: cada letra recebe um símbolo exclusivo,
 * sorteado com Fisher–Yates. A mesma chave vale para o passatempo inteiro.
 */
export function createCipherKey(rng: Rng): CipherKey {
  const ids = shuffle(
    SYMBOLS.map((s) => s.id),
    rng,
  );
  const key: CipherKey = {};
  for (let i = 0; i < ALPHABET.length; i++) key[ALPHABET[i]] = ids[i];
  return key;
}
