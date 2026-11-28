import type { LexiconEntry } from '../types';

export interface WidgetInflectionPayload {
    word: string;
    originalMeaning: string;
    formName: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every(item => typeof item === 'string');

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;

/** La frontera IPC puede entregar cualquier valor, aunque el contrato diga `string`. */
export const parseWidgetAddWord = (payload: unknown): string | null =>
    isNonEmptyString(payload) ? payload.trim() : null;

export const parseWidgetInflection = (payload: unknown): WidgetInflectionPayload | null => {
    if (!isRecord(payload)) return null;
    const { word, originalMeaning, formName } = payload;
    if (!isNonEmptyString(word) || !isNonEmptyString(originalMeaning) || !isNonEmptyString(formName)) return null;
    return {
        word: word.trim(),
        originalMeaning: originalMeaning.trim(),
        formName: formName.trim(),
    };
};

export const isWidgetSearchTerm = (payload: unknown): payload is string => isNonEmptyString(payload);

/** Solo valida la forma que consumen los handlers; no exige un `LexiconEntry` completo. */
export const isWidgetLexiconEntry = (value: unknown): value is LexiconEntry =>
    isRecord(value)
    && isStringArray(value.Léxema)
    && isStringArray(value.Significado)
    && typeof value.Categoría === 'string';
