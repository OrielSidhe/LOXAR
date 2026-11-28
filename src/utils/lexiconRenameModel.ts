import type { LexiconData } from '../types';

export interface LexiconRenamePlan {
    lexicons: Record<string, LexiconData>;
    names: string[];
    renamed: LexiconData;
    activeName: string | null;
}

/**
 * Calcula el estado resultante de renombrar un léxico sin mutar el anterior.
 * Devuelve `null` cuando la operación no aplica, para que el llamador pueda
 * distinguir un no-op de un renombrado real y no anunciar un éxito falso.
 */
export const planLexiconRename = (
    lexicons: Readonly<Record<string, LexiconData>>,
    activeName: string | null,
    oldName: string,
    newName: string,
): LexiconRenamePlan | null => {
    const source = lexicons[oldName];
    if (!source || !newName || oldName === newName || lexicons[newName]) return null;

    const renamed: LexiconData = {
        ...source,
        metadata: { ...source.metadata, conlangName: newName },
    };
    const nextLexicons: Record<string, LexiconData> = {};
    const names: string[] = [];
    for (const name of Object.keys(lexicons)) {
        const nextName = name === oldName ? newName : name;
        nextLexicons[nextName] = name === oldName ? renamed : lexicons[name];
        names.push(nextName);
    }

    return {
        lexicons: nextLexicons,
        names,
        renamed,
        activeName: activeName === oldName ? newName : activeName,
    };
};
