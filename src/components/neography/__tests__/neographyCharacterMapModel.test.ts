import { describe, expect, it } from 'vitest';
import type { Glyph, NeographyProfile } from '../../../types';
import {
    assignCharacterToGlyph,
    findGlyphIdForCharacter,
    getAvailableSuggestedCharacters,
    getCharacterAssignments,
    getCharactersForGlyph,
    getUnassignedGlyphs,
    removeCharacterAssignment,
    validateCharacterKey,
} from '../neographyCharacterMapModel';

const glyph = (id: string, name: string): Glyph => ({
    id,
    name,
    unicode: 'E001',
    svgPathMain: 'M 0 0',
    viewBox: { width: 250, height: 250 },
});

const makeProfile = (overrides: Partial<NeographyProfile> = {}): NeographyProfile => ({
    glyphs: [glyph('g-a', 'alfa'), glyph('g-b', 'beta'), glyph('g-c', 'gamma')],
    characterMap: { a: 'g-a', b: 'g-b' },
    ligatures: {},
    ...overrides,
});

describe('validateCharacterKey', () => {
    it('acepta un carácter simple y recorta espacios extremos', () => {
        expect(validateCharacterKey('  a ')).toEqual({ ok: true, value: 'a' });
    });

    it('acepta secuencias cortas sin espacios (dígrafos)', () => {
        expect(validateCharacterKey('ch')).toEqual({ ok: true, value: 'ch' });
    });

    it('rechaza vacío, espacios internos y claves demasiado largas', () => {
        expect(validateCharacterKey('   ').ok).toBe(false);
        expect(validateCharacterKey('a b').ok).toBe(false);
        expect(validateCharacterKey('abcde').ok).toBe(false);
    });
});

describe('assignCharacterToGlyph', () => {
    it('añade una asignación nueva sin mutar el mapa original', () => {
        const profile = makeProfile();
        const next = assignCharacterToGlyph(profile.characterMap, 'c', 'g-c');
        expect(next).toEqual({ a: 'g-a', b: 'g-b', c: 'g-c' });
        expect(profile.characterMap).toEqual({ a: 'g-a', b: 'g-b' });
    });

    it('mueve el carácter cuando ya apuntaba a otro glifo', () => {
        const profile = makeProfile();
        const next = assignCharacterToGlyph(profile.characterMap, 'a', 'g-b');
        expect(next).toEqual({ a: 'g-b', b: 'g-b' });
        expect(getCharactersForGlyph(next, 'g-a')).toEqual([]);
        expect(getCharactersForGlyph(next, 'g-b')).toEqual(['a', 'b']);
    });

    it('devuelve el mismo mapa si ya estaba asignado a ese glifo o falta dato', () => {
        const profile = makeProfile();
        expect(assignCharacterToGlyph(profile.characterMap, 'a', 'g-a')).toBe(profile.characterMap);
        expect(assignCharacterToGlyph(profile.characterMap, ' ', 'g-a')).toBe(profile.characterMap);
        expect(assignCharacterToGlyph(profile.characterMap, 'z', '')).toBe(profile.characterMap);
    });
});

describe('removeCharacterAssignment', () => {
    it('quita solo la asignación pedida', () => {
        const profile = makeProfile();
        expect(removeCharacterAssignment(profile.characterMap, 'a')).toEqual({ b: 'g-b' });
        expect(profile.characterMap).toEqual({ a: 'g-a', b: 'g-b' });
    });

    it('devuelve el mismo mapa si el carácter no estaba asignado', () => {
        const profile = makeProfile();
        expect(removeCharacterAssignment(profile.characterMap, 'z')).toBe(profile.characterMap);
    });
});

describe('consultas del mapa', () => {
    it('findGlyphIdForCharacter resuelve y tolera espacios extremos', () => {
        const profile = makeProfile();
        expect(findGlyphIdForCharacter(profile.characterMap, 'a')).toBe('g-a');
        expect(findGlyphIdForCharacter(profile.characterMap, ' b ')).toBe('g-b');
        expect(findGlyphIdForCharacter(profile.characterMap, 'z')).toBeUndefined();
    });

    it('getCharacterAssignments ordena por carácter y resuelve el glifo', () => {
        const profile = makeProfile({ characterMap: { b: 'g-b', a: 'g-a', x: 'g-borrado' } });
        const assignments = getCharacterAssignments(profile);
        expect(assignments.map(a => a.character)).toEqual(['a', 'b', 'x']);
        expect(assignments[0].glyph?.name).toBe('alfa');
        // Una asignación huérfana (glifo borrado) se reporta sin glifo, no se oculta.
        expect(assignments[2].glyph).toBeUndefined();
        expect(assignments[2].glyphId).toBe('g-borrado');
    });

    it('getUnassignedGlyphs devuelve los glifos sin ningún carácter', () => {
        const profile = makeProfile();
        expect(getUnassignedGlyphs(profile).map(g => g.id)).toEqual(['g-c']);
    });

    it('getAvailableSuggestedCharacters excluye los ya asignados', () => {
        const profile = makeProfile();
        const available = getAvailableSuggestedCharacters(profile);
        expect(available).not.toContain('a');
        expect(available).not.toContain('b');
        expect(available).toContain('c');
        expect(available).toContain('ñ');
    });
});
