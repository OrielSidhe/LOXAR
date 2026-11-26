import { describe, expect, it } from 'vitest';
import type { Glyph } from '../../../types';
import {
    appendHistorySnapshot,
    getPathKeyForLayer,
    glyphPathUpdate,
    hasLayerPathUpdate,
    historyUpdatesFromGlyphUpdate,
    pickLayerPaths,
    type GlyphLayerPaths,
} from '../neographyEditorModel';

const glyph: Glyph = {
    id: 'g1',
    name: 'glifo',
    svgPathMain: 'M 0 0',
    svgPathUpper: 'M 1 1',
    viewBox: { width: 250, height: 250 },
};

describe('neographyEditorModel', () => {
    it('asigna cada capa a su clave canónica del glifo', () => {
        expect(getPathKeyForLayer('main')).toBe('svgPathMain');
        expect(getPathKeyForLayer('upper')).toBe('svgPathUpper');
        expect(getPathKeyForLayer('lower')).toBe('svgPathLower');
    });

    it('construye actualizaciones parciales sin casts para cada una de las tres claves', () => {
        expect(glyphPathUpdate('svgPathMain', 'M 2 2')).toEqual({ svgPathMain: 'M 2 2' });
        expect(glyphPathUpdate('svgPathUpper', 'M 3 3')).toEqual({ svgPathUpper: 'M 3 3' });
        expect(glyphPathUpdate('svgPathLower', 'M 4 4')).toEqual({ svgPathLower: 'M 4 4' });
    });

    it('degrada los paths ausentes a cadena vacía al leer la historia', () => {
        expect(pickLayerPaths(glyph)).toEqual({ main: 'M 0 0', upper: 'M 1 1', lower: '' });
    });

    it('extrae sólo los cambios de capa del payload y detecta su presencia', () => {
        const updates: Partial<Glyph> = { name: 'otro', anchors: { top: { x: 1, y: 2 } }, svgPathLower: 'M 5 5' };
        expect(historyUpdatesFromGlyphUpdate(updates)).toEqual({ lower: 'M 5 5' });
        expect(hasLayerPathUpdate(updates)).toBe(true);
        expect(hasLayerPathUpdate({ name: 'otro' })).toBe(false);
        expect(historyUpdatesFromGlyphUpdate({ svgPathMain: '' })).toEqual({ main: '' });
    });

    it('añade un snapshot inmutable conservando el pasado', () => {
        const history: GlyphLayerPaths[] = [{ main: 'a', upper: '', lower: '' }];
        const next = appendHistorySnapshot(history, 0, { main: 'x', upper: 'y', lower: 'z' }, { main: 'b' });
        expect(next).toEqual([
            { main: 'a', upper: '', lower: '' },
            { main: 'b', upper: '', lower: '' },
        ]);
        expect(history).toHaveLength(1);
    });

    it('descarta el futuro al dibujar después de deshacer', () => {
        const history: GlyphLayerPaths[] = [
            { main: 'a', upper: '', lower: '' },
            { main: 'b', upper: '', lower: '' },
            { main: 'c', upper: '', lower: '' },
        ];
        const next = appendHistorySnapshot(history, 0, { main: 'x', upper: 'y', lower: 'z' }, { upper: 'u' });
        expect(next).toEqual([
            { main: 'a', upper: '', lower: '' },
            { main: 'a', upper: 'u', lower: '' },
        ]);
    });

    it('usa el fallback del glifo cuando no hay índice válido', () => {
        const next = appendHistorySnapshot([], -1, pickLayerPaths(glyph), { lower: 'M 6 6' });
        expect(next).toEqual([{ main: 'M 0 0', upper: 'M 1 1', lower: 'M 6 6' }]);
    });
});
