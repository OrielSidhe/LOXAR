/**
 * Pure boundary helpers for the semantic audit panel.
 * The category `<select>` produces plain strings; only the canonical
 * CoreLexiconCategory union may reach AssignedWord on save.
 */

import type { CoreLexiconCategory } from '../types/coreLexicon';

/** Single source of truth for the selectable semantic categories. */
export const CORE_LEXICON_CATEGORIES: readonly CoreLexiconCategory[] = [
    'Naturaleza',
    'Elementos',
    'Anatomía',
    'Verbs of Motion',
    'Verbs of Perception',
    'Verbs of Communication',
    'Verbs of Thinking',
    'Verbs of Emotion',
    'Verbs of State',
    'Adjetivos de Calidad',
    'Cantidad y Número',
    'Tiempo',
    'Lugar y Dirección',
    'Personas y Roles',
    'Objetos Cotidianos',
];

/** Badge colors keyed exhaustively by the canonical category union. */
export const CATEGORY_COLORS: Readonly<Record<CoreLexiconCategory, string>> = {
    'Naturaleza': '#22c55e',
    'Elementos': '#3b82f6',
    'Anatomía': '#ef4444',
    'Verbs of Motion': '#f59e0b',
    'Verbs of Perception': '#8b5cf6',
    'Verbs of Communication': '#06b6d4',
    'Verbs of Thinking': '#ec4899',
    'Verbs of Emotion': '#f43f5e',
    'Verbs of State': '#6366f1',
    'Adjetivos de Calidad': '#14b8a6',
    'Cantidad y Número': '#84cc16',
    'Tiempo': '#64748b',
    'Lugar y Dirección': '#a855f7',
    'Personas y Roles': '#e11d48',
    'Objetos Cotidianos': '#0ea5e9',
};

/** Type guard for values coming from the DOM or persisted data. */
export function isCoreLexiconCategory(value: string): value is CoreLexiconCategory {
    return (CORE_LEXICON_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Keep the current category when the incoming value is not canonical.
 * Prevents an injected or stale option from being written to the pool.
 */
export function parseCoreLexiconCategory(
    value: string,
    fallback: CoreLexiconCategory,
): CoreLexiconCategory {
    return isCoreLexiconCategory(value) ? value : fallback;
}
