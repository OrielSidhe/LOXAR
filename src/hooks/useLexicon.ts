import { useState, useCallback, useEffect } from 'react';
import { LexiconEntry, NewLexiconEntry, GenerativeProfile, MissingWord, CategoryOperation, HyphenOperation, NeographyProfile, InflectionProfile, LexiconData, GrammarManifest, CorpusEntry } from '../types';
import { batchDetermineCategory, generateBatchWords } from '../services/geminiService';
import { parseFileContent, processMappedData, inferRootFromLexeme } from '../services/parser';
import type { ConlangDocument } from '../services/conlangDocImporter';
import { conlangDocDataFromDocument, reconcileConlangDocData } from '../services/conlangDocStore';
import type { ConlangDocData } from '../services/conlangDocStore';
import type { LexiconRow } from '../services/parser';
import { getErrorMessage } from '../utils/entryEditorModel';
import { planLexiconRename } from '../utils/lexiconRenameModel';
import { planLexiconDeletion } from '../utils/lexiconDeleteModel';
import { isTauri, listLexiconNames, loadLexicon, saveLexicon, deleteLexicon as sqlDeleteLexicon } from '../services/sqlStorage';
import {
  DEFAULT_FUNCTIONS,
  getDefaultProfile,
  getDefaultNeographyProfile,
  getDefaultInflectionProfile,
  getDefaultGrammarManifest,
  normalizeGrammarManifest,
  normalizeLexiconData,
} from '../services/normalize';
import { useUndoRedo } from './useUndoRedo';

const LEXICON_STORAGE_KEY_PREFIX = 'conlang_lexicon_manager_';

export interface Conflict {
    existing: LexiconEntry;
    incoming: NewLexiconEntry;
}

/** Resultado observable de `aiFillMissingFields` para el botón que lo dispara. */
export interface AiFillMissingResult {
    /** Campos realmente completados. `0` significa que no había nada que hacer. */
    count: number;
    /** `true` cuando el hook ya emitió una notificación de error (perfil incompleto o proveedor caído). */
    errorNotified: boolean;
}

export interface ImportState {
    step: 'idle' | 'map_headers' | 'resolve_conflicts' | 'sanitize_file' | 'repair_characters' | 'error';
    rawData?: LexiconRow[];
    headers?: string[];
    mapping?: { [key: string]: keyof NewLexiconEntry | 'extra' | '' };
    conflicts?: Conflict[];
    processedData?: NewLexiconEntry[];
    error?: string;
    warnings?: string[];
    errorContent?: string | null;
    parseError?: string | null;
    rawContent?: string; // Original file content for character repair
    /** Documento de conlang completo (Fase 2): viaja con el flujo para
     *  persistir casos/pronombres/inconsistencias al completar. */
    conlangDoc?: ConlangDocument;
}

/** Resultado observable de `startImportProcess` para quien restaura un backup. */
export interface ImportStartResult {
    completed: boolean;
    error?: string;
}

interface LexiconState {
    activeLexiconName: string | null;
    lexicons: { [name: string]: LexiconData };
    isDirty: boolean;
}

// NOTE: DEFAULT_FUNCTIONS and the getDefault*/normalize* helpers now live in
// `src/services/normalize.ts` (single source of truth for normalization).
// They are imported at the top of this file.

const reindexLexicon = (lexicon: NewLexiconEntry[]): LexiconEntry[] => {
    return lexicon.map((entry, index) => ({ ...entry, ID: (index + 1).toString() } as LexiconEntry));
};

const areArraysEqualIgnoringOrder = (a: string[], b: string[]): boolean => {
    if (a.length !== b.length) return false;
    const sortedA = [...a].sort();
    const sortedB = [...b].sort();
    return sortedA.every((val, index) => val === sortedB[index]);
};

const sortAndReindex = (lexicon: NewLexiconEntry[]): LexiconEntry[] => {
    const sorted = [...lexicon].sort((a, b) => (a.Significado[0] || '').localeCompare(b.Significado[0] || ''));
    return reindexLexicon(sorted);
};

const appendAndSortEntry = (entries: LexiconEntry[] | undefined, data: NewLexiconEntry): LexiconEntry[] =>
    sortAndReindex([...(entries || []), { ...data, ID: '0' }]);

const getUniqueLexiconName = (baseName: string, lexicons: { [name: string]: LexiconData }): string => {
    if (!lexicons[baseName]) return baseName;
    let index = 2;
    let candidate = `${baseName} ${index}`;
    while (lexicons[candidate]) {
        index += 1;
        candidate = `${baseName} ${index}`;
    }
    return candidate;
};

// NOTE: `normalizeEntry` and `normalizeLexiconData` now live in
// `src/services/normalize.ts` (single source of truth for normalization).

const getInitialState = (): LexiconState => {
    try {
        const lexiconListKey = `${LEXICON_STORAGE_KEY_PREFIX}list`;
        const storedLexiconList = localStorage.getItem(lexiconListKey);
        const lexiconNames = storedLexiconList ? JSON.parse(storedLexiconList) : [];

        const lexicons: { [name: string]: LexiconData } = {};
        for (const name of lexiconNames) {
            const storedLexicon = localStorage.getItem(`${LEXICON_STORAGE_KEY_PREFIX}${name}`);
            if (storedLexicon) {
                try {
                    lexicons[name] = normalizeLexiconData(JSON.parse(storedLexicon), name, '');
                } catch (e) {
                    console.error(`Failed to load lexicon "${name}" from localStorage`, e);
                }
            }
        }

        const activeLexiconName = localStorage.getItem(`${LEXICON_STORAGE_KEY_PREFIX}active`) || (lexiconNames.length > 0 ? lexiconNames[0] : null);
        if (Object.keys(lexicons).length > 0) return { lexicons, activeLexiconName, isDirty: false };

    } catch (error) { console.error("Failed to load lexicons from localStorage", error); }

    return { activeLexiconName: null, lexicons: {}, isDirty: false };
};

export const useLexicon = (
    showNotification: (message: string, type: 'success' | 'error') => void,
    setIsLoading: (loading: boolean) => void,
    setLoadingMessage: (message: string) => void,
) => {
    const [state, setState] = useState<LexiconState>(getInitialState);
    const [importState, setImportState] = useState<ImportState>({ step: 'idle' });
    const [previousState, setPreviousState] = useState<LexiconState | null>(null);
    const [pendingLexiconSwitch, setPendingLexiconSwitch] = useState<string | null>(null);
    
    // Undo/Redo stack for lexical entries changes
    const undoRedo = useUndoRedo<LexiconState>(state);

    const activeLexicon = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.entries || [] : [];
    const activeProfile = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.profile || getDefaultProfile() : getDefaultProfile();
    const activeNeographyProfile = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.neography || getDefaultNeographyProfile() : getDefaultNeographyProfile();
    const activeInflectionProfile = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.inflection || getDefaultInflectionProfile() : getDefaultInflectionProfile();
    const activeGrammar = state.activeLexiconName ? normalizeGrammarManifest(state.lexicons[state.activeLexiconName]?.grammar) : getDefaultGrammarManifest();
    const activeCorpus = state.activeLexiconName ? (state.lexicons[state.activeLexiconName]?.corpus || []) : [];
    const activeMetadata = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.metadata : null;
    const activeCustomFunctions = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.customFunctions || [] : [];
    const wordsAddedSinceSave = state.activeLexiconName ? state.lexicons[state.activeLexiconName]?.wordsAddedSinceSave || 0 : 0;
    const lexiconNames = Object.keys(state.lexicons);

    /**
     * Espejo SQLite: la escritura en localStorage ya ocurrió, así que un fallo
     * aquí no invalida la operación; pero tragar el rejection dejaba creer al
     * usuario que el cambio sobreviviría al reinicio (Tauri hidrata desde
     * SQLite). Notificar el motivo convierte el fallo silencioso en visible.
     */
    const mirrorToSqlite = useCallback((label: string, operation: () => Promise<void>): void => {
        if (!isTauri()) return;
        operation().catch((error: unknown) => {
            console.error(`Failed to ${label} in SQLite`, error);
            showNotification(
                'Los cambios se guardaron en este equipo, pero no se pudo sincronizar con la base de datos local. Pueden perderse al reiniciar la app.',
                'error',
            );
        });
    }, [showNotification]);

    const updateActiveLexicon = useCallback((updates: Partial<LexiconData>, makeDirty: boolean = true, newWordsCount?: number) => {
        setState(prevState => {
            if (!prevState.activeLexiconName) return prevState;
            if (makeDirty && !prevState.isDirty) setPreviousState(prevState);

            const currentLexicon = prevState.lexicons[prevState.activeLexiconName];
            const updatedLexicon = { ...currentLexicon, ...updates };
            if (newWordsCount !== undefined) {
                updatedLexicon.wordsAddedSinceSave = (currentLexicon.wordsAddedSinceSave || 0) + newWordsCount;
            }

            const newState = {
                ...prevState,
                lexicons: { ...prevState.lexicons, [prevState.activeLexiconName!]: updatedLexicon },
                isDirty: makeDirty ? true : prevState.isDirty,
            };
            
            undoRedo.set(newState);
            return newState;
        });
    }, [undoRedo]);

    const updateActiveLexiconEntries = useCallback((newEntries: LexiconEntry[], makeDirty: boolean = true, newWordsCount: number = 0) => {
        updateActiveLexicon({ entries: newEntries }, makeDirty, newWordsCount);
    }, [updateActiveLexicon]);

    const createImportedLexicon = useCallback((requestedName: string, mainLanguage: string, data?: Partial<LexiconData>, makeDirty: boolean = true) => {
        const lexiconName = getUniqueLexiconName(requestedName, state.lexicons);
        const lexiconData = normalizeLexiconData(
            {
                ...data,
                metadata: {
                    conlangName: lexiconName,
                    mainLanguage,
                    ...(data?.metadata || {}),
                },
            },
            lexiconName,
            mainLanguage
        );

        setPreviousState(state);
        setState(prevState => ({
            lexicons: { ...prevState.lexicons, [lexiconName]: lexiconData },
            activeLexiconName: lexiconName,
            isDirty: makeDirty,
        }));
        localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, lexiconName);
        return { lexiconName, lexiconData };
    }, [state]);

    const applyLexiconSwitch = useCallback((name: string | null) => {
        setPreviousState(null);
        setState(prevState => ({ ...prevState, activeLexiconName: name, isDirty: false }));
        localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, name || '');
    }, [setPreviousState]);

    const setActiveLexicon = useCallback((name: string | null) => {
        // Sin `window.confirm`: en el webview de Tauri no es un diálogo fiable
        // (no bloquea ni devuelve resultado). Con cambios sin guardar se pide
        // confirmación explícita mostrando el léxico actual y el destino.
        if (name !== null && !state.lexicons[name]) return;
        if (state.isDirty && name !== state.activeLexiconName) {
            setPendingLexiconSwitch(name);
            return;
        }
        applyLexiconSwitch(name);
    }, [state.isDirty, state.activeLexiconName, state.lexicons, applyLexiconSwitch]);

    const confirmDiscardLexiconSwitch = useCallback(() => {
        const name = pendingLexiconSwitch;
        if (name === null) return;
        setPendingLexiconSwitch(null);
        if (state.lexicons[name]) applyLexiconSwitch(name);
    }, [pendingLexiconSwitch, state.lexicons, applyLexiconSwitch]);

    const cancelDiscardLexiconSwitch = useCallback(() => setPendingLexiconSwitch(null), []);

    const createNewLexicon = useCallback((conlangName: string, mainLanguage: string) => {
        if (state.lexicons[conlangName]) throw new Error(`Ya existe un léxico con el nombre "${conlangName}".`);
        setPreviousState(state);
        setState(prevState => {
            const newLexiconData: LexiconData = {
                entries: [],
                profile: getDefaultProfile(), neography: getDefaultNeographyProfile(), inflection: getDefaultInflectionProfile(),
                grammar: getDefaultGrammarManifest(),
                corpus: [],
                metadata: { conlangName, mainLanguage }, wordsAddedSinceSave: 0,
                customFunctions: [...DEFAULT_FUNCTIONS].sort(),
                schemaVersion: 1,
            };
            return {
                lexicons: { ...prevState.lexicons, [conlangName]: newLexiconData },
                activeLexiconName: conlangName, isDirty: true,
            };
        });
    }, [state]);

    const renameLexicon = useCallback((oldName: string, newName: string): boolean => {
        if (!oldName || !newName || oldName === newName) return false;
        if (state.lexicons[newName]) throw new Error(`Ya existe un léxico con el nombre "${newName}".`);
        const plan = planLexiconRename(state.lexicons, state.activeLexiconName, oldName, newName);
        if (!plan) return false;
        try {
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}${newName}`, JSON.stringify(plan.renamed));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, JSON.stringify(plan.names));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, plan.activeName || '');
            localStorage.removeItem(`${LEXICON_STORAGE_KEY_PREFIX}${oldName}`);
        } catch (error) {
            console.error('Failed to persist renamed lexicon', error);
            showNotification('No se pudo renombrar el léxico: error al guardar los cambios.', 'error');
            return false;
        }
        // El espejo SQLite se reescribe antes de borrar el nombre anterior: si la
        // escritura falla, el léxico original sigue disponible en la base.
        mirrorToSqlite('mirror renamed lexicon', () =>
            saveLexicon(newName, plan.renamed).then(() => sqlDeleteLexicon(oldName)));
        setPreviousState(state);
        setState(prevState => ({
            ...prevState,
            lexicons: plan.lexicons,
            activeLexiconName: plan.activeName,
            isDirty: true,
        }));
        return true;
    }, [state, showNotification, mirrorToSqlite]);

    /**
     * Elimina el léxico y persiste el resultado antes de confirmar éxito.
     * Devuelve false en un no-op o si la escritura falla (ya con notificación),
     * para que el handler no anuncie una eliminación que no ocurrió.
     */
    const deleteLexicon = useCallback((name: string): boolean => {
        const plan = planLexiconDeletion(state.lexicons, state.activeLexiconName, name);
        if (!plan) return false;
        try {
            // Apunta la lista y el activo al estado posterior ANTES de borrar la
            // clave: una lectura intermedia nunca ve un puntero al léxico ido.
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, JSON.stringify(plan.names));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, plan.activeName || '');
            localStorage.removeItem(`${LEXICON_STORAGE_KEY_PREFIX}${name}`);
        } catch (error) {
            console.error('Failed to persist lexicon deletion', error);
            try {
                localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, JSON.stringify(Object.keys(state.lexicons)));
                localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, state.activeLexiconName || '');
            } catch (rollbackError) {
                console.error('Failed to roll back lexicon deletion', rollbackError);
            }
            showNotification('No se pudo eliminar el léxico: error al guardar los cambios.', 'error');
            return false;
        }
        mirrorToSqlite('delete lexicon from SQLite', () => sqlDeleteLexicon(name));
        setPreviousState(state);
        setState(prevState => ({
            ...prevState,
            lexicons: plan.lexicons,
            activeLexiconName: plan.activeName,
            isDirty: true,
        }));
        return true;
    }, [state, showNotification, mirrorToSqlite]);

    const addWord = useCallback((newEntryData: NewLexiconEntry) => {
        if (!state.activeLexiconName) return;
        updateActiveLexiconEntries(appendAndSortEntry(state.lexicons[state.activeLexiconName]?.entries, newEntryData), true, 1);
    }, [state.activeLexiconName, state.lexicons, updateActiveLexiconEntries]);

    /**
     * Ruta del widget: agrega la entrada y la persiste en el MISMO tick.
     * `addWord` + `saveChanges()` escribía el `state` del render anterior, así
     * que la palabra nunca llegaba a localStorage y el widget anunciaba éxito.
     * Devuelve false (ya con notificación) si no hay léxico activo o falla la
     * escritura.
     */
    const addWordAndSave = useCallback((newEntryData: NewLexiconEntry): boolean => {
        const name = state.activeLexiconName;
        if (!name || !state.lexicons[name]) {
            showNotification('No hay un léxico activo. Creá uno antes de agregar desde el widget.', 'error');
            return false;
        }
        const entries = appendAndSortEntry(state.lexicons[name].entries, newEntryData);
        const lexiconToSave: LexiconData = { ...state.lexicons[name], entries, wordsAddedSinceSave: 0 };
        try {
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}${name}`, JSON.stringify(lexiconToSave));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, JSON.stringify(Object.keys(state.lexicons)));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, name);
            mirrorToSqlite('save widget entry', () => saveLexicon(name, lexiconToSave));
        } catch (error) {
            console.error('Failed to save widget entry', error);
            showNotification('Error al guardar los cambios.', 'error');
            return false;
        }
        const nextState: LexiconState = {
            ...state,
            lexicons: { ...state.lexicons, [name]: lexiconToSave },
            isDirty: false,
        };
        setPreviousState(state);
        undoRedo.set(nextState);
        setState(nextState);
        return true;
    }, [state, showNotification, undoRedo, mirrorToSqlite]);

    const addBatchWords = useCallback((entries: NewLexiconEntry[]) => {
        if (!state.activeLexiconName) return;
        let currentEntries = [...(state.lexicons[state.activeLexiconName]?.entries || [])];
        currentEntries.push(...entries.map(e => ({ ...e, ID: '0' })));
        updateActiveLexiconEntries(sortAndReindex(currentEntries), true, entries.length);
    }, [state.activeLexiconName, state.lexicons, updateActiveLexiconEntries]);

    const editWord = useCallback((id: string, updatedEntry: LexiconEntry) => {
        const index = activeLexicon.findIndex(entry => entry.ID === id);
        if (index !== -1) {
            const newEntries = [...activeLexicon];
            newEntries[index] = updatedEntry;
            updateActiveLexiconEntries(sortAndReindex(newEntries));
        }
    }, [activeLexicon, updateActiveLexiconEntries]);

    const deleteWord = useCallback((id: string) => {
        const newEntries = activeLexicon.filter(entry => entry.ID !== id);
        updateActiveLexiconEntries(sortAndReindex(newEntries), true, -1);
    }, [activeLexicon, updateActiveLexiconEntries]);

    const deleteBatchWords = useCallback((ids: Set<string>) => {
        const newEntries = activeLexicon.filter(entry => !ids.has(entry.ID));
        updateActiveLexiconEntries(sortAndReindex(newEntries), true, -ids.size);
    }, [activeLexicon, updateActiveLexiconEntries]);

    const batchUpdateFunction = useCallback((ids: Set<string>, newFunction: string) => {
        const newEntries = activeLexicon.map(entry => ids.has(entry.ID) ? { ...entry, Categoría: newFunction } : entry);
        updateActiveLexiconEntries(sortAndReindex(newEntries));
    }, [activeLexicon, updateActiveLexiconEntries]);

    const getLexiconSample = useCallback((count: number): LexiconEntry[] => {
        if (!state.activeLexiconName) return [];
        const shuffled = [...(state.lexicons[state.activeLexiconName]?.entries || [])].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, count);
    }, [state.lexicons, state.activeLexiconName]);

    const getLexiconEntries = useCallback((name: string): LexiconEntry[] | undefined => {
        return state.lexicons[name]?.entries;
    }, [state.lexicons]);

    const updateGenerativeProfile = useCallback((newProfile: GenerativeProfile) => updateActiveLexicon({ profile: newProfile }), [updateActiveLexicon]);
    const updateNeographyProfile = useCallback((newProfile: NeographyProfile) => updateActiveLexicon({ neography: newProfile }), [updateActiveLexicon]);
    const updateInflectionProfile = useCallback((newProfile: InflectionProfile) => updateActiveLexicon({ inflection: newProfile }), [updateActiveLexicon]);
    const updateCorpus = useCallback((newCorpus: CorpusEntry[]) => updateActiveLexicon({ corpus: newCorpus }), [updateActiveLexicon]);
    const updateConlangDoc = useCallback((newData: ConlangDocData) => updateActiveLexicon({ conlangDoc: newData }), [updateActiveLexicon]);

    /**
     * Fase 2: persiste los casos/pronombres/inconsistencias del documento
     * importado como datos editables del léxico activo, reconciliando contra
     * lo ya guardado (reimportar no duplica ni pisa ediciones). Se invoca en
     * los puntos donde la importación de léxico se completa o se reconcilia.
     */
    const persistImportedConlangDoc = useCallback((doc: ConlangDocument | undefined) => {
        if (!doc || (doc.cases.length === 0 && doc.pronouns.length === 0 && doc.inconsistencies.length === 0)) return;
        if (!state.activeLexiconName) return;
        const current = state.lexicons[state.activeLexiconName]?.conlangDoc;
        const { data } = reconcileConlangDocData(current, conlangDocDataFromDocument(doc));
        updateActiveLexicon({ conlangDoc: data });
    }, [state.activeLexiconName, state.lexicons, updateActiveLexicon]);

    const cancelImport = useCallback(() => setImportState({ step: 'idle' }), []);

    // Import process handler - detects backup files vs individual entries
    const startImportProcess = useCallback(async (fileContent: string): Promise<ImportStartResult> => {
        try {
            const replacementChar = '\uFFFD';
            const hasCorruption = fileContent.includes(replacementChar) || /Ã[\x80-\xBF]/g.test(fileContent);

            if (hasCorruption) {
                setImportState({ step: 'repair_characters', rawContent: fileContent });
                return { completed: false };
            }

            const parseResult = await parseFileContent(fileContent);
            const { successfulData, errorContent, error, headers, warnings, isLexiconBackup, backupData, conlangDoc } = parseResult;

            // Un backup se persiste por completo antes de anunciar éxito. La
            // lista y el puntero activo se restauran si alguna escritura falla:
            // dejar "active" apuntando a un léxico inexistente rompía el arranque.
            if (isLexiconBackup && backupData) {
                const requestedName = backupData.metadata?.conlangName || 'Léxico Importado';
                const mainLanguage = backupData.metadata?.mainLanguage || 'Español';
                const previousActive = localStorage.getItem(`${LEXICON_STORAGE_KEY_PREFIX}active`);
                const previousList = localStorage.getItem(`${LEXICON_STORAGE_KEY_PREFIX}list`);
                let imported: { lexiconName: string; lexiconData: LexiconData } | null = null;
                try {
                    imported = createImportedLexicon(requestedName, mainLanguage, backupData, false);
                    localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}${imported.lexiconName}`, JSON.stringify(imported.lexiconData));
                    localStorage.setItem(
                        `${LEXICON_STORAGE_KEY_PREFIX}list`,
                        JSON.stringify([...new Set([...Object.keys(state.lexicons), imported.lexiconName])]),
                    );
                } catch (writeError) {
                    console.error('Failed to persist imported lexicon', writeError);
                    try {
                        if (previousActive === null) localStorage.removeItem(`${LEXICON_STORAGE_KEY_PREFIX}active`);
                        else localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, previousActive);
                        if (previousList === null) localStorage.removeItem(`${LEXICON_STORAGE_KEY_PREFIX}list`);
                        else localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, previousList);
                        if (imported) localStorage.removeItem(`${LEXICON_STORAGE_KEY_PREFIX}${imported.lexiconName}`);
                    } catch (rollbackError) {
                        console.error('Failed to roll back lexicon import', rollbackError);
                    }
                    setState(state);
                    setPreviousState(null);
                    const message = 'No se pudo guardar el léxico importado.';
                    setImportState({ step: 'error', error: message });
                    return { completed: false, error: message };
                }
                mirrorToSqlite('mirror imported lexicon', () => saveLexicon(imported.lexiconName, imported.lexiconData));
                showNotification(`Léxico "${imported.lexiconName}" importado exitosamente con ${imported.lexiconData.entries.length} entradas.`, 'success');
                setImportState({ step: 'idle' });
                return { completed: true };
            }

            if (!state.activeLexiconName) {
                createImportedLexicon('Léxico Importado', 'Español', undefined, true);
                showNotification('Creé un léxico nuevo para recibir la importación.', 'success');
            }

            if (errorContent) {
                setImportState({ step: 'sanitize_file', rawData: successfulData, errorContent, parseError: error, headers, warnings, rawContent: fileContent, conlangDoc });
            } else {
                setImportState({ step: 'map_headers', rawData: successfulData, headers, warnings, mapping: {}, conflicts: [], processedData: [], rawContent: fileContent, conlangDoc });
            }
            return { completed: false };
        } catch (e) {
            const message = getErrorMessage(e) || 'Error al procesar el archivo.';
            setImportState({ step: 'error', error: message });
            return { completed: false, error: message };
        }
    }, [showNotification, state, state.lexicons, state.activeLexiconName, createImportedLexicon, mirrorToSqlite]);

    const proceedWithValidEntries = useCallback(() => {
        if (importState.step !== 'sanitize_file' || !importState.rawData || importState.rawData.length === 0) {
            cancelImport();
            return;
        }
        setImportState(prev => ({ ...prev, step: 'map_headers', errorContent: null, parseError: null }));
    }, [importState, cancelImport]);

    const resanitizeAndContinue = useCallback(async (updatedErrorContent: string): Promise<{ success: boolean; error?: string }> => {
        if (importState.step !== 'sanitize_file') return { success: false, error: 'Invalid state' };
        try {
            const { successfulData, errorContent, error, conlangDoc } = await parseFileContent(updatedErrorContent);
            if (errorContent) {
                setImportState(prev => ({ ...prev, errorContent, parseError: error }));
                return { success: false, error: error || 'El contenido todavía tiene errores.' };
            }
            setImportState(prev => ({ ...prev, step: 'map_headers', rawData: [...(prev.rawData || []), ...successfulData], errorContent: null, parseError: null, conlangDoc: conlangDoc ?? prev.conlangDoc }));
            return { success: true };
        } catch (e) {
            const message = getErrorMessage(e);
            setImportState(prev => ({ ...prev, parseError: message }));
            return { success: false, error: message };
        }
    }, [importState]);

    const setImportMapping = useCallback((mapping: { [key: string]: keyof NewLexiconEntry | 'extra' | '' }) => {
        if (!importState.rawData) return;
        const processed = processMappedData(importState.rawData, mapping);
        const conflicts: Conflict[] = [];
        const nonConflicts: NewLexiconEntry[] = [];
        processed.forEach(incoming => {
            const existing = activeLexicon.find(e => e.Significado.some(s => incoming.Significado.includes(s)) && e.Categoría === incoming.Categoría);
            if (existing && (existing.Raíz !== incoming.Raíz || !areArraysEqualIgnoringOrder(existing.Léxema, incoming.Léxema))) {
                conflicts.push({ existing, incoming });
            } else if (!existing) {
                nonConflicts.push(incoming);
            }
        });
        if (conflicts.length > 0) {
            setImportState(prev => ({ ...prev, step: 'resolve_conflicts', processedData: nonConflicts, conflicts }));
        } else if (nonConflicts.length === 0) {
            // Reimportar un archivo ya presente no incorpora nada: anunciar
            // «0 entradas importadas.» como éxito engañaba al usuario y, además,
            // addBatchWords([]) marcaba el léxico como sucio sin ningún cambio.
            // Fase 2: aunque el léxico no agregue entradas, los casos y
            // pronombres sí se reconcilian contra lo guardado.
            persistImportedConlangDoc(importState.conlangDoc);
            showNotification('No se importaron entradas: las filas ya existen en el léxico o no son válidas.', 'error');
            setImportState({ step: 'idle' });
        } else {
            addBatchWords(nonConflicts);
            persistImportedConlangDoc(importState.conlangDoc);
            showNotification(`${nonConflicts.length} entradas importadas.`, 'success');
            setImportState({ step: 'idle' });
        }
    }, [importState.rawData, importState.conlangDoc, activeLexicon, addBatchWords, showNotification, persistImportedConlangDoc]);

    const resolveConflict = useCallback((resolution: 'keep' | 'replace') => {
        if (!importState.conflicts || importState.conflicts.length === 0) return;
        const remainingConflicts = [...importState.conflicts];
        const conflict = remainingConflicts.shift();
        let newProcessed = [...(importState.processedData || [])];
        if (resolution === 'replace' && conflict) {
            deleteWord(conflict.existing.ID);
            newProcessed.push(conflict.incoming);
        }
        if (remainingConflicts.length > 0) {
            setImportState(prev => ({ ...prev, processedData: newProcessed, conflicts: remainingConflicts }));
        } else {
            // Fase 2: al cerrar la resolución de conflictos también se
            // persisten los datos del documento (casos/pronombres/preguntas).
            persistImportedConlangDoc(importState.conlangDoc);
            // «Conservar» en todos los conflictos sin entradas nuevas previas
            // deja el léxico intacto: eso no es un éxito de importación.
            if (newProcessed.length === 0) {
                showNotification('No se importaron entradas: conservaste todas las existentes.', 'error');
            } else {
                addBatchWords(newProcessed);
                showNotification(`${newProcessed.length} entradas importadas.`, 'success');
            }
            setImportState({ step: 'idle' });
        }
    }, [importState.conflicts, importState.processedData, importState.conlangDoc, addBatchWords, deleteWord, showNotification, persistImportedConlangDoc]);

    const applyCharacterRepair = useCallback(async (repairedData: string, replacements: Map<string, string>) => {
        // Log repairs for user feedback
        const repairCount = replacements.size;
        if (repairCount > 0) {
            showNotification(`${repairCount} tipo(s) de caracteres reparados.`, 'success');
        }

        // Continue with normal import flow using repaired data
        try {
            const { successfulData, errorContent, error, headers, warnings, conlangDoc } = await parseFileContent(repairedData);
            if (errorContent) {
                setImportState({ step: 'sanitize_file', rawData: successfulData, errorContent, parseError: error, headers, warnings, rawContent: repairedData, conlangDoc });
            } else {
                setImportState({ step: 'map_headers', rawData: successfulData, headers, warnings, mapping: {}, conflicts: [], processedData: [], rawContent: repairedData, conlangDoc });
            }
        } catch (e) {
            setImportState({ step: 'error', error: getErrorMessage(e) || 'Error al procesar el archivo reparado.' });
        }
    }, [showNotification]);

    const aiCompleteFunctions = useCallback(async (allowedFunctions: string[], onProgress?: (p: number, t: number) => void) => {
        if (!activeLexicon || activeLexicon.length === 0) return { count: 0 };
        const entriesToComplete = activeLexicon
            .filter(e => e.Significado?.[0] && (!e.Categoría || ['desconocida', 'n/a'].includes(e.Categoría)))
            .map(e => ({ id: e.ID, significado: e.Significado[0] }));
        if (entriesToComplete.length === 0) return { count: 0 };

        const results = await batchDetermineCategory(entriesToComplete.map(e => ({ id: e.id, significado: e.significado })), onProgress);
        const functionsById = new Map(results.map(res => [res.id, res.categoria]));
        const newEntries = activeLexicon.map(entry => functionsById.has(entry.ID) ? { ...entry, Categoría: functionsById.get(entry.ID) as string } : entry);
        const newFunctions = new Set(results.map(r => r.categoria).filter(Boolean) as string[]);

        updateActiveLexicon({
            entries: sortAndReindex(newEntries),
            customFunctions: Array.from(new Set([...allowedFunctions, ...newFunctions])).sort(),
        });
        return { count: results.length };
    }, [activeLexicon, updateActiveLexicon]);

    const aiFillMissingFields = useCallback(async (onProgress?: (p: number, t: number) => void): Promise<AiFillMissingResult> => {
        if (!activeProfile?.consonants?.length || !activeProfile.vowels?.length || !activeProfile.syllableStructures?.length) {
            showNotification("Por favor, completa el Perfil Generativo antes de usar esta función.", "error"); return { count: 0, errorNotified: true };
        }
        setIsLoading(true);
        let currentEntries = [...activeLexicon];
        let totalFuncs = 0, totalLex = 0, totalRoots = 0;
        try {
            setLoadingMessage("Paso 1/3: Completando categorías...");
            const entriesToCat = currentEntries.filter(e => e.Significado?.[0] && (!e.Categoría || ['desconocida', 'n/a'].includes(e.Categoría)));
            if (entriesToCat.length > 0) {
                const results = await batchDetermineCategory(entriesToCat.map(e => ({ id: e.ID, significado: e.Significado[0] })), onProgress);
                const functionsById = new Map(results.map(r => [r.id, r.categoria]));
                currentEntries = currentEntries.map(e => functionsById.has(e.ID) ? { ...e, Categoría: functionsById.get(e.ID) as string } : e);
                totalFuncs = results.length;
            }

            setLoadingMessage(`Paso 2/3: Generando lexemas...\n${totalFuncs} categorías completadas.`);
            const entriesToGen = currentEntries.filter(e => e.Significado?.[0] && e.Categoría && !['desconocida', 'n/a'].includes(e.Categoría) && (!e.Léxema || e.Léxema.length === 0 || !e.Léxema[0]));
            if (entriesToGen.length > 0) {
                const wordsToGen: MissingWord[] = entriesToGen.map(e => ({ Significado: e.Significado[0], Categoría: e.Categoría }));
                const generated = await generateBatchWords(wordsToGen, getLexiconSample(50), activeProfile, onProgress);
                const genMap = new Map(generated.map(w => [`${w.Significado[0]}-${w.Categoría}`, w]));
                currentEntries = currentEntries.map(e => {
                    const key = `${e.Significado[0]}-${e.Categoría}`;
                    if (genMap.has(key)) {
                        const g = genMap.get(key)!;
                        return { ...e, Raíz: g.Raíz, Léxema: g.Léxema, extraData: { ...e.extraData, aiGenerated: true } };
                    }
                    return e;
                });
                totalLex = generated.length;
            }

            setLoadingMessage(`Paso 3/3: Infiriendo raíces...\n${totalLex} lexemas generados.`);
            currentEntries = currentEntries.map(e => {
                if (e.Léxema?.[0] && !e.Raíz) {
                    totalRoots++;
                    return { ...e, Raíz: inferRootFromLexeme(e.Léxema[0]) };
                }
                return e;
            });
            const count = totalFuncs + totalLex + totalRoots;
            // Sin cambios reales no se escribe el léxico (marcaría el proyecto
            // como sucio) ni se anuncia éxito: el botón haría creer que trabajó.
            if (count === 0) return { count: 0, errorNotified: false };
            updateActiveLexiconEntries(sortAndReindex(currentEntries));
            showNotification(`¡Proceso finalizado! ${totalFuncs} categorías, ${totalLex} lexemas, y ${totalRoots} raíces completadas.`, 'success');
            return { count, errorNotified: false };
        } catch (e) {
            showNotification(e instanceof Error ? e.message : "Ocurrió un error.", 'error');
            return { count: 0, errorNotified: true };
        }
        finally { setIsLoading(false); }
    }, [activeLexicon, activeProfile, activeCustomFunctions, getLexiconSample, showNotification, setIsLoading, setLoadingMessage, updateActiveLexiconEntries]);

    const manageFunctions = useCallback((operations: CategoryOperation[]) => {
        if (!state.activeLexiconName) return;
        let currentEntries = [...(state.lexicons[state.activeLexiconName]?.entries || [])];
        let currentFunctions = new Set(state.lexicons[state.activeLexiconName]?.customFunctions || []);
        operations.forEach(op => {
            if (op.type === 'merge') {
                const fromSet = new Set(op.from);
                currentEntries = currentEntries.map(e => fromSet.has(e.Categoría) ? { ...e, Categoría: op.to } : e);
                op.from.forEach(f => currentFunctions.delete(f)); currentFunctions.add(op.to);
            } else if (op.type === 'rename') {
                currentEntries = currentEntries.map(e => e.Categoría === op.from ? { ...e, Categoría: op.to } : e);
                currentFunctions.delete(op.from); currentFunctions.add(op.to);
            } else if (op.type === 'delete') {
                currentEntries = currentEntries.map(e => e.Categoría === op.category ? { ...e, Categoría: 'desconocida' } : e);
                currentFunctions.delete(op.category);
            }
        });
        updateActiveLexicon({ entries: sortAndReindex(currentEntries), customFunctions: Array.from(currentFunctions).sort() });
    }, [state.activeLexiconName, state.lexicons, updateActiveLexicon]);

    const addCustomFunction = useCallback((newFunction: string) => {
        if (!state.activeLexiconName) return;
        const trimmed = newFunction.trim();
        if (!trimmed) return;
        const currentFns = state.lexicons[state.activeLexiconName]?.customFunctions || [];
        if (currentFns.includes(trimmed)) return;
        updateActiveLexicon({ customFunctions: [...currentFns, trimmed].sort() });
    }, [state.activeLexiconName, state.lexicons, updateActiveLexicon]);

    const manageHyphens = useCallback((op: HyphenOperation) => {
        const categorySet = new Set(op.categories);
        let changedCount = 0;
        const updatedEntries = activeLexicon.map(entry => {
            if (!categorySet.has(entry.Categoría.toLowerCase())) return entry;
            let hasChanged = false;
            const newLexemas = entry.Léxema.map(lex => {
                let newLex = lex;
                if (op.type === 'add') {
                    const cat = entry.Categoría.toLowerCase();
                    if (cat.includes('prefijo') && !newLex.endsWith('-')) newLex = `${newLex}-`;
                    if (cat.includes('sufijo') && !newLex.startsWith('-')) newLex = `-${newLex}`;
                    if (cat.includes('infijo') && (!newLex.startsWith('-') || !newLex.endsWith('-'))) newLex = `-${newLex}-`.replace(/--/g, '-');
                    if (cat.includes('verbo') && !newLex.endsWith('-')) newLex = `${newLex}-`;
                } else { newLex = newLex.replace(/^-+|-+$/g, ''); }
                if (newLex !== lex) hasChanged = true;
                return newLex;
            });
            if (hasChanged) { changedCount++; return { ...entry, Léxema: newLexemas }; }
            return entry;
        });
        if (changedCount > 0) {
            updateActiveLexiconEntries(sortAndReindex(updatedEntries));
            showNotification(`${changedCount} entradas fueron actualizadas.`, 'success');
        } else { showNotification('Ninguna entrada necesitó cambios.', 'success'); }
    }, [activeLexicon, updateActiveLexiconEntries, showNotification]);

    const updateGrammarManifest = useCallback((manifest: GrammarManifest) => {
        if (!state.activeLexiconName) return;
        setState(prev => ({
            ...prev,
            lexicons: {
                ...prev.lexicons,
                [prev.activeLexiconName!]: {
                    ...prev.lexicons[prev.activeLexiconName!],
                    grammar: manifest
                }
            },
            isDirty: true
        }));
    }, [state.activeLexiconName]);

    const upsertLexiconData = useCallback((name: string, data: LexiconData) => {
        // Persistir ANTES de mutar el estado: si una escritura falla (cuota o
        // permisos), el caller aborta y no queda un proyecto restaurado a medias.
        // La lista se reconstruye desde el almacenamiento real, no desde
        // `state.lexicons`: en un bucle de restauración el closure es obsoleto
        // y solo sobrevivía el último léxico.
        const listKey = `${LEXICON_STORAGE_KEY_PREFIX}list`;
        let names: string[];
        try {
            const stored = localStorage.getItem(listKey);
            const parsed: unknown = stored ? JSON.parse(stored) : [];
            names = Array.isArray(parsed)
                ? parsed.filter((entry): entry is string => typeof entry === 'string')
                : [];
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}${name}`, JSON.stringify(data));
            localStorage.setItem(listKey, JSON.stringify([...new Set([...names, name])]));
        } catch (error) {
            throw new Error(
                `No se pudo restaurar el léxico "${name}": ${error instanceof Error ? error.message : 'error desconocido'}`,
            );
        }
        setState(prev => ({
            ...prev,
            lexicons: { ...prev.lexicons, [name]: normalizeLexiconData(data, name, data.metadata?.mainLanguage || 'Español') },
            activeLexiconName: prev.activeLexiconName || name,
        }));
    }, []);

    const undoChange = useCallback(() => {
        if (undoRedo.canUndo) {
            undoRedo.undo();
            setState(undoRedo.present);
        } else if (previousState) {
            setState(previousState);
            setPreviousState(null);
        }
    }, [undoRedo, previousState]);

    // On mount inside Tauri, hydrate state from the SQLite store.
    // In the browser the state already came from localStorage in getInitialState.
    useEffect(() => {
        if (!isTauri()) return;
        let cancelled = false;
        (async () => {
            const names = await listLexiconNames();
            const lexicons: { [name: string]: LexiconData } = {};
            for (const name of names) {
                const data = await loadLexicon(name);
                if (data) lexicons[name] = data;
            }
            if (cancelled || Object.keys(lexicons).length === 0) return;
            const active = localStorage.getItem(`${LEXICON_STORAGE_KEY_PREFIX}active`) || names[0];
            setState({ lexicons, activeLexiconName: active, isDirty: false });
        })().catch((e) => console.error('Failed to hydrate lexicons from SQLite', e));
        return () => { cancelled = true; };
    }, []);

    const saveChanges = useCallback((): boolean => {
        const activeName = state.activeLexiconName;
        if (!activeName) return false;
        try {
            const lexiconToSave = { ...state.lexicons[activeName], wordsAddedSinceSave: 0 };
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}${activeName}`, JSON.stringify(lexiconToSave));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}list`, JSON.stringify(Object.keys(state.lexicons)));
            localStorage.setItem(`${LEXICON_STORAGE_KEY_PREFIX}active`, activeName);

            // Mirror to SQLite when running inside Tauri.
            mirrorToSqlite('save lexicon', () => saveLexicon(activeName, lexiconToSave));

            setState(prev => {
                return {
                    ...prev,
                    lexicons: { ...prev.lexicons, [activeName]: { ...prev.lexicons[activeName], wordsAddedSinceSave: 0 } },
                    isDirty: false,
                };
            });
            setPreviousState(null);
            return true;
        } catch (error) {
            console.error("Failed to save lexicon", error);
            showNotification('Error al guardar los cambios.', 'error');
            return false;
        }
    }, [state, showNotification, mirrorToSqlite]);

    return {
        activeLexicon, activeLexiconName: state.activeLexiconName, activeProfile, activeNeographyProfile,
        activeInflectionProfile, activeGrammar, activeCorpus, activeMetadata, activeCustomFunctions, lexicons: state.lexicons,
        lexiconNames, isDirty: state.isDirty, canUndo: undoRedo.canUndo || previousState !== null, importState, wordsAddedSinceSave,

        setActiveLexicon, pendingLexiconSwitch, confirmDiscardLexiconSwitch, cancelDiscardLexiconSwitch, createNewLexicon, renameLexicon, deleteLexicon, addWord, addWordAndSave, addBatchWords, editWord,
        deleteWord, deleteBatchWords, batchUpdateFunction, getLexiconSample, getLexiconEntries, updateActiveLexicon,
        updateActiveLexiconEntries, updateGenerativeProfile, updateNeographyProfile, updateInflectionProfile, updateCorpus, updateConlangDoc, updateGrammarManifest, saveChanges, undoChange,
        startImportProcess, cancelImport, setImportMapping, resolveConflict, proceedWithValidEntries,
        resanitizeAndContinue, applyCharacterRepair, aiCompleteFunctions, aiFillMissingFields, manageFunctions, addCustomFunction, manageHyphens,
        upsertLexiconData,
    };
};
