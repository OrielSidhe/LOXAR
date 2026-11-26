import type { Glyph } from '../../types';

/**
 * Forma heredada de un glifo: los perfiles antiguos guardaban el path principal
 * en `svgPath` y no garantizaban `svgPathMain`, `svgPathUpper` ni `width`.
 */
export type LegacyGlyph = Omit<Glyph, 'svgPathMain' | 'svgPathUpper' | 'svgPathLower' | 'width'> & {
    svgPathMain?: string;
    svgPathUpper?: string;
    svgPathLower?: string;
    width?: number;
    svgPath?: string;
};

/**
 * Normaliza un glifo heredado a la forma canónica `Glyph`, conservando todos
 * los campos presentes y degradando los ausentes a los valores por defecto
 * históricos (path vacío y ancho 250).
 */
export const migrateLegacyGlyph = (glyph: LegacyGlyph): Glyph => ({
    ...glyph,
    svgPathMain: glyph.svgPathMain || glyph.svgPath || '',
    svgPathUpper: glyph.svgPathUpper || '',
    svgPathLower: glyph.svgPathLower || '',
    width: glyph.width || 250,
});
