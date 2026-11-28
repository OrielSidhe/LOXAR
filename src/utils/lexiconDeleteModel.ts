import type { LexiconData } from '../types';

export interface LexiconDeletionPlan {
    lexicons: Record<string, LexiconData>;
    names: string[];
    activeName: string | null;
}

/**
 * Calcula el estado resultante de eliminar un léxico sin mutar el anterior.
 * Devuelve `null` cuando el léxico no existe, para que el llamador pueda
 * distinguir un no-op de una eliminación real y no anunciar un éxito falso.
 */
export const planLexiconDeletion = (
    lexicons: Readonly<Record<string, LexiconData>>,
    activeName: string | null,
    name: string,
): LexiconDeletionPlan | null => {
    if (!name || !lexicons[name]) return null;

    const nextLexicons: Record<string, LexiconData> = {};
    const names: string[] = [];
    for (const current of Object.keys(lexicons)) {
        if (current === name) continue;
        nextLexicons[current] = lexicons[current];
        names.push(current);
    }

    return {
        lexicons: nextLexicons,
        names,
        activeName: activeName === name ? (names[0] ?? null) : activeName,
    };
};
