import type { NewLexiconEntry } from '../types';

/**
 * Campos del léxico que el importador puede mapear desde una columna del archivo.
 * Derivado de `NewLexiconEntry`: si el contrato canónico cambia, `tsc` lo detecta.
 */
export type ImportMappingField = Extract<
    keyof NewLexiconEntry,
    'Significado' | 'Léxema' | 'Categoría' | 'Raíz' | 'externalID'
>;

/** Valor posible de un `<select>` de mapeo: campo canónico, dato extra o sin asignar. */
export type ImportMappingValue = ImportMappingField | 'extra' | '';

/** Catálogo único de campos canónicos; alimenta las opciones y valida la frontera. */
export const IMPORT_MAPPING_FIELDS: readonly ImportMappingField[] = [
    'Significado',
    'Léxema',
    'Categoría',
    'Raíz',
    'externalID',
];

export const isImportMappingValue = (value: string): value is ImportMappingValue =>
    value === '' ||
    value === 'extra' ||
    (IMPORT_MAPPING_FIELDS as readonly string[]).includes(value);

/**
 * Normaliza el valor libre de un `<select>` a la unión canónica.
 * Un valor inesperado degrada a `'extra'`: conserva el comportamiento previo de
 * las columnas que el importador no reconoce.
 */
export const parseImportMappingValue = (
    value: string,
    fallback: ImportMappingValue = 'extra',
): ImportMappingValue => (isImportMappingValue(value) ? value : fallback);

type HeaderAlias = readonly [ImportMappingField, readonly string[]];

const HEADER_ALIASES: readonly HeaderAlias[] = [
    ['Significado', ['significado', 'meaning', 'native', 'translation']],
    ['Léxema', ['léxema', 'lexema', 'word', 'conlang', 'headword']],
    ['Categoría', ['categoría', 'category', 'type', 'pos', 'partofspeech']],
    ['Raíz', ['raíz', 'raiz', 'root']],
    ['externalID', ['id', 'extid', 'externalid']],
];

const normalizeHeader = (header: string): string => header.toLowerCase().replace(/[\s_-]/g, '');

/**
 * Pre-asigna columnas por nombre normalizado. Cada campo canónico se usa una
 * sola vez; el resto de columnas se guarda como dato extra.
 */
export const buildInitialMapping = (headers: readonly string[]): Record<string, ImportMappingValue> => {
    const initialMapping: Record<string, ImportMappingValue> = {};
    const usedFields = new Set<ImportMappingField>();

    for (const header of headers) {
        const lowerHeader = normalizeHeader(header);
        const match = HEADER_ALIASES.find(
            ([field, aliases]) => !usedFields.has(field) && (aliases as readonly string[]).includes(lowerHeader),
        );

        if (match) {
            initialMapping[header] = match[0];
            usedFields.add(match[0]);
        } else {
            initialMapping[header] = 'extra';
        }
    }

    return initialMapping;
};
