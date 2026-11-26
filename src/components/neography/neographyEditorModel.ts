/**
 * neographyEditorModel.ts — Modelo puro del editor de neografía.
 *
 * Extraído de `NeographyEditor.tsx` (CLN/P1) para eliminar los `any` de la
 * historia de dibujo y de la actualización de capas sin cambiar el
 * comportamiento: las tres capas siguen siendo las únicas que se guardan en
 * el historial y los snapshots siguen siendo inmutables.
 */

import type { Glyph } from '../../types';

export type DrawingLayer = 'main' | 'upper' | 'lower';
export type GlyphPathKey = 'svgPathMain' | 'svgPathUpper' | 'svgPathLower';

export type GlyphLayerPaths = {
    main: string;
    upper: string;
    lower: string;
};

const PATH_KEYS: readonly GlyphPathKey[] = ['svgPathMain', 'svgPathUpper', 'svgPathLower'];

/** Devuelve la clave canónica del path de una capa del editor. */
export function getPathKeyForLayer(layer: DrawingLayer): GlyphPathKey {
    switch (layer) {
        case 'main': return 'svgPathMain';
        case 'upper': return 'svgPathUpper';
        case 'lower': return 'svgPathLower';
    }
}

/**
 * Actualización parcial de un glifo con un solo path, sin casts: la unión de
 * claves se resuelve en ramas exhaustivas.
 */
export function glyphPathUpdate(key: GlyphPathKey, value: string): Partial<Glyph> {
    switch (key) {
        case 'svgPathMain': return { svgPathMain: value };
        case 'svgPathUpper': return { svgPathUpper: value };
        case 'svgPathLower': return { svgPathLower: value };
    }
}

/** Estado inicial de la historia, con los paths ausentes degradados a ''. */
export function pickLayerPaths(glyph: Pick<Glyph, GlyphPathKey>): GlyphLayerPaths {
    return {
        main: glyph.svgPathMain ?? '',
        upper: glyph.svgPathUpper ?? '',
        lower: glyph.svgPathLower ?? '',
    };
}

/** Extrae del payload sólo los cambios de path que pertenecen a la historia. */
export function historyUpdatesFromGlyphUpdate(updates: Partial<Glyph>): Partial<GlyphLayerPaths> {
    const result: Partial<GlyphLayerPaths> = {};
    if (updates.svgPathMain !== undefined) result.main = updates.svgPathMain;
    if (updates.svgPathUpper !== undefined) result.upper = updates.svgPathUpper;
    if (updates.svgPathLower !== undefined) result.lower = updates.svgPathLower;
    return result;
}

/**
 * Añade un snapshot descartando el futuro (comportamiento de deshacer/rehacer
 * original). El fallback se usa sólo cuando no hay índice válido.
 */
export function appendHistorySnapshot(
    history: GlyphLayerPaths[],
    historyIndex: number,
    fallback: GlyphLayerPaths,
    updates: Partial<GlyphLayerPaths>,
): GlyphLayerPaths[] {
    const currentState = history[historyIndex] ?? fallback;
    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push({ ...currentState, ...updates });
    return nextHistory;
}

/** True si el payload contiene al menos un path de capa editable. */
export function hasLayerPathUpdate(updates: Partial<Glyph>): boolean {
    return PATH_KEYS.some(key => updates[key] !== undefined);
}
