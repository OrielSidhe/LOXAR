/**
 * NeographyText.tsx
 * ----------------------------------------------------------------------------
 * Renderizador mínimo de texto usando:
 *   - Mapa de caracteres (`characterMap`) para transliteración -> glifo.
 *   - Ligaduras (`ligatures`) para reemplazo de secuencias.
 *   - Dirección de escritura (`writingDirection`).
 *   - Fuente personalizada cargada en el host.
 *
 * No modifica el perfil; es presentacional puro.
 * ----------------------------------------------------------------------------
 */
import React, { useMemo } from 'react';
import type { NeographyProfile } from '../types';
import {
  applyLigatures,
  mapToGlyphIds,
  resolveTextLayout,
} from '../utils/neographyTextModel';

export interface NeographyTextProps {
  profile: NeographyProfile;
  text: string;
  className?: string;
}

const fallbackProfile: NeographyProfile = {
  glyphs: [],
  characterMap: {},
  ligatures: {},
};

export { applyLigatures, mapToGlyphIds, resolveTextLayout } from '../utils/neographyTextModel';

const NeographyText: React.FC<NeographyTextProps> = ({ profile = fallbackProfile, text, className }) => {
  const mapped = useMemo(() => applyLigatures(text, profile.ligatures || {}), [text, profile.ligatures]);
  const glyphIds = useMemo(() => mapToGlyphIds(mapped, profile.characterMap || {}), [mapped, profile.characterMap]);
  const layout = useMemo(() => resolveTextLayout(profile.writingDirection), [profile.writingDirection]);

  const chars = useMemo(() => {
    const parts = glyphIds.split('');
    return parts.map((glyphId: string, idx: number) => {
      const glyph = profile.glyphs?.find((g) => g.id === glyphId);
      const render = glyph?.unicode || glyphId;
      return <span key={`${idx}-${glyphId}`}>{render}</span>;
    });
  }, [glyphIds, profile.glyphs]);

  return (
    <span
      className={className}
      style={layout}
    >
      {chars.length ? chars : <span className="opacity-40">{text}</span>}
    </span>
  );
};

export default NeographyText;
