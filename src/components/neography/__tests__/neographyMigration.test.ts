import { describe, expect, it } from 'vitest';
import type { Glyph } from '../../../types';
import { migrateLegacyGlyph, type LegacyGlyph } from '../neographyMigration';

describe('neographyMigration', () => {
    it('migra el path heredado svgPath a svgPathMain', () => {
        const legacy: LegacyGlyph = {
            id: 'g1',
            name: 'glifo',
            svgPath: 'M 0 0 L 10 10',
            viewBox: { width: 250, height: 250 },
        };

        const result = migrateLegacyGlyph(legacy);

        expect(result.svgPathMain).toBe('M 0 0 L 10 10');
        expect(result.svgPathUpper).toBe('');
        expect(result.svgPathLower).toBe('');
        expect(result.width).toBe(250);
        expect(result.id).toBe('g1');
        expect(result.viewBox).toEqual({ width: 250, height: 250 });
    });

    it('conserva svgPathMain existente y no lo sobrescribe con svgPath', () => {
        const result = migrateLegacyGlyph({
            id: 'g2',
            name: 'glifo',
            svgPathMain: 'M 1 1',
            svgPath: 'M 2 2',
            width: 300,
        });

        expect(result.svgPathMain).toBe('M 1 1');
        expect(result.width).toBe(300);
    });

    it('degrada a path vacío y ancho por defecto sin campos de path', () => {
        const result = migrateLegacyGlyph({
            id: 'g3',
            name: 'glifo',
            viewBox: { width: 250, height: 250 },
        });

        expect(result.svgPathMain).toBe('');
        expect(result.width).toBe(250);
    });

    it('acepta un Glyph canónico sin alterar sus campos', () => {
        const canonical: Glyph = {
            id: 'g4',
            name: 'glifo',
            unicode: 'E000',
            svgPathMain: 'M 5 5',
            svgPathUpper: 'M 6 6',
            svgPathLower: 'M 7 7',
            viewBox: { width: 300, height: 300 },
            width: 320,
            isCombining: true,
        };

        expect(migrateLegacyGlyph(canonical)).toEqual(canonical);
    });
});
