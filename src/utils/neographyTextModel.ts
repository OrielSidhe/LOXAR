/**
 * neographyTextModel.ts
 * ----------------------------------------------------------------------------
 * Lógica presentacional pura del renderizador de texto neográfico.
 *
 * `NeographyProfile.writingDirection` admite tres valores, pero la propiedad
 * `direction` de CSS solo acepta `ltr`/`rtl`. El valor `ttb` se traduce a
 * `writing-mode: vertical-rl`, que es la forma CSS de una escritura vertical
 * de arriba abajo. Así el perfil se respeta sin casts en el componente.
 * ----------------------------------------------------------------------------
 */
import type { NeographyProfile } from '../types';

export type NeographyWritingDirection = NonNullable<NeographyProfile['writingDirection']>;

export interface NeographyTextLayout {
  direction: 'ltr' | 'rtl';
  writingMode: 'horizontal-tb' | 'vertical-rl';
  unicodeBidi: 'plaintext';
}

const HORIZONTAL_LTR: NeographyTextLayout = {
  direction: 'ltr',
  writingMode: 'horizontal-tb',
  unicodeBidi: 'plaintext',
};

const HORIZONTAL_RTL: NeographyTextLayout = {
  direction: 'rtl',
  writingMode: 'horizontal-tb',
  unicodeBidi: 'plaintext',
};

const VERTICAL_TTB: NeographyTextLayout = {
  direction: 'ltr',
  writingMode: 'vertical-rl',
  unicodeBidi: 'plaintext',
};

export const resolveTextLayout = (
  direction: NeographyWritingDirection | undefined,
): NeographyTextLayout => {
  if (direction === 'rtl') return HORIZONTAL_RTL;
  if (direction === 'ttb') return VERTICAL_TTB;
  return HORIZONTAL_LTR;
};

export const applyLigatures = (
  raw: string,
  ligatures: Record<string, string>,
): string => {
  const entries = Object.entries(ligatures)
    .filter(([key]) => key.trim().length > 0)
    .sort((a, b) => b[0].length - a[0].length);

  if (!entries.length) return raw;
  let out = raw;
  for (const [key, glyphId] of entries) {
    out = out.split(key).join(glyphId);
  }
  return out;
};

export const mapToGlyphIds = (
  text: string,
  characterMap: Record<string, string>,
): string => {
  const ordered = Object.keys(characterMap).sort((a, b) => b.length - a.length);
  let out = text;
  for (const key of ordered) {
    if (!key) continue;
    out = out.split(key).join(characterMap[key]);
  }
  return out;
};
