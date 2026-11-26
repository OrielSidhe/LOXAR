import { describe, expect, it } from 'vitest';
import {
    buildInitialMapping,
    IMPORT_MAPPING_FIELDS,
    isImportMappingValue,
    parseImportMappingValue,
} from '../importMappingModel';

describe('importMappingModel', () => {
    it('expone el catálogo canónico completo y lo valida en la frontera', () => {
        expect(IMPORT_MAPPING_FIELDS).toEqual([
            'Significado',
            'Léxema',
            'Categoría',
            'Raíz',
            'externalID',
        ]);
        IMPORT_MAPPING_FIELDS.forEach(field => expect(isImportMappingValue(field)).toBe(true));
    });

    it('reconoce los valores centinela del select', () => {
        expect(isImportMappingValue('extra')).toBe(true);
        expect(isImportMappingValue('')).toBe(true);
    });

    it('rechaza valores fuera del catálogo', () => {
        expect(isImportMappingValue('significado')).toBe(false);
        expect(isImportMappingValue('ID')).toBe(false);
        expect(isImportMappingValue('otro')).toBe(false);
    });

    it('conserva los valores válidos y degrada los inesperados a dato extra', () => {
        expect(parseImportMappingValue('Raíz')).toBe('Raíz');
        expect(parseImportMappingValue('extra')).toBe('extra');
        expect(parseImportMappingValue('')).toBe('');
        expect(parseImportMappingValue('otro')).toBe('extra');
        expect(parseImportMappingValue('otro', '')).toBe('');
    });

    it('pre-asigna columnas por alias en español e inglés', () => {
        expect(buildInitialMapping(['Meaning', 'Word', 'Category', 'Root', 'External ID'])).toEqual({
            Meaning: 'Significado',
            Word: 'Léxema',
            Category: 'Categoría',
            Root: 'Raíz',
            'External ID': 'externalID',
        });
    });

    it('no repite un campo canónico y manda el resto a dato extra', () => {
        expect(buildInitialMapping(['meaning', 'Meaning', 'Notas', 'id'])).toEqual({
            meaning: 'Significado',
            Meaning: 'extra',
            Notas: 'extra',
            id: 'externalID',
        });
    });
});
