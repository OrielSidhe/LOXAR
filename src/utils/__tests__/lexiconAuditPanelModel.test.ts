import { describe, expect, it } from 'vitest';
import {
    CATEGORY_COLORS,
    CORE_LEXICON_CATEGORIES,
    isCoreLexiconCategory,
    parseCoreLexiconCategory,
} from '../lexiconAuditPanelModel';

describe('lexiconAuditPanelModel', () => {
    it('expone el catálogo canónico completo de 15 categorías', () => {
        expect(CORE_LEXICON_CATEGORIES).toHaveLength(15);
        expect(new Set(CORE_LEXICON_CATEGORIES).size).toBe(15);
        CORE_LEXICON_CATEGORIES.forEach(category => {
            expect(isCoreLexiconCategory(category)).toBe(true);
        });
    });

    it('acepta el guard solo para categorías exactas', () => {
        expect(isCoreLexiconCategory('Naturaleza')).toBe(true);
        expect(isCoreLexiconCategory('Objetos Cotidianos')).toBe(true);
        expect(isCoreLexiconCategory('naturaleza')).toBe(false);
        expect(isCoreLexiconCategory(' Naturaleza')).toBe(false);
        expect(isCoreLexiconCategory('')).toBe(false);
        expect(isCoreLexiconCategory('otro')).toBe(false);
        expect(isCoreLexiconCategory('Verbs of Motion<script>')).toBe(false);
    });

    it('conserva valores válidos y degrada los inesperados a la categoría previa', () => {
        expect(parseCoreLexiconCategory('Elementos', 'Naturaleza')).toBe('Elementos');
        expect(parseCoreLexiconCategory('otro', 'Tiempo')).toBe('Tiempo');
        expect(parseCoreLexiconCategory('', 'Anatomía')).toBe('Anatomía');
        expect(parseCoreLexiconCategory('naturaleza', 'Naturaleza')).toBe('Naturaleza');
    });

    it('tiene un color para cada categoría del catálogo', () => {
        CORE_LEXICON_CATEGORIES.forEach(category => {
            expect(CATEGORY_COLORS[category]).toMatch(/^#[0-9a-f]{6}$/);
        });
        expect(Object.keys(CATEGORY_COLORS)).toHaveLength(CORE_LEXICON_CATEGORIES.length);
    });
});
