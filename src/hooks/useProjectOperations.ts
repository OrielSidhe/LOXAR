import { useCallback, useMemo, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile, exists } from '@tauri-apps/plugin-fs';
import { createEmptyProject, projectToJson, projectFromJson, isLoxarProject, LOXAR_PROJECT_VERSION, type LoxarProject, type LoxarCanvasState } from '../services/projectFile';
import { loadLexicon, listLexiconNames } from '../services/sqlStorage';
import { loadSessionCache, saveSessionCache } from '../services/sessionCache';
import { buildLexiconExport, EXPORT_FORMAT_LABELS, type ExportFormat } from '../utils/lexiconExport';
import { getErrorMessage } from '../utils/entryEditorModel';
import type {
    LexiconEntry,
    LexiconMetadata,
    GenerativeProfile,
    NeographyProfile,
    InflectionProfile,
    LexiconData,
    GrammarManifest,
    CorpusEntry,
} from '../types';
import type { ThemeId } from '../services/themeService';
import type { AppTabId } from '../utils/appTabs';

export interface UseProjectOperationsOptions {
    activeLexicon: LexiconEntry[];
    activeLexiconName: string | null;
    activeMetadata: LexiconMetadata | null;
    activeGrammar: GrammarManifest;
    activeProfile: GenerativeProfile;
    activeCustomFunctions: string[];
    themeId: ThemeId;
    exportPath: string | null;
    projectPath: string | null;
    isProjectDirty: boolean;
    isDirty: boolean;
    canvasState: LoxarCanvasState;
    sessionCacheData: { tourCompleted?: boolean } | null;
    activeTab: AppTabId;
    showNotification: (message: string, type: 'success' | 'error') => void;
    setIsLoading: (loading: boolean) => void;
    setLoadingMessage: (message: string) => void;
    setProjectPath: (path: string | null) => void;
    setCanvasState: (state: LoxarCanvasState) => void;
    setIsProjectDirty: (dirty: boolean) => void;
    setProjectLastSaved: (date: Date | null) => void;
    setActiveTab: (tab: AppTabId) => void;
    setExportPath: (path: string | null) => void;
    setBackups: (backups: string[]) => void;
    lexicons: Record<string, LexiconData>;
    lexiconHook: {
        saveChanges: () => boolean;
        upsertLexiconData: (name: string, data: LexiconData) => void;
        updateGrammarManifest: (manifest: GrammarManifest) => void;
        updateGenerativeProfile: (profile: GenerativeProfile) => void;
        updateNeographyProfile: (profile: NeographyProfile) => void;
        updateInflectionProfile: (profile: InflectionProfile) => void;
        updateCorpus: (corpus: CorpusEntry[]) => void;
        addCustomFunction: (fn: string) => void;
        startImportProcess: (content: string) => void;
        activeNeographyProfile: NeographyProfile;
        activeInflectionProfile: InflectionProfile;
        activeCorpus: CorpusEntry[];
    };
}

export interface ProjectConfirmRequest {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
}

export function useProjectOperations(options: UseProjectOperationsOptions) {
    const {
        activeLexicon,
        activeLexiconName,
        activeMetadata,
        activeGrammar,
        activeProfile,
        activeCustomFunctions,
        themeId,
        exportPath,
        projectPath,
        isProjectDirty,
        isDirty,
        canvasState,
        sessionCacheData,
        activeTab,
        showNotification,
        setIsLoading,
        setLoadingMessage,
        setProjectPath,
        setCanvasState,
        setIsProjectDirty,
        setProjectLastSaved,
        setActiveTab,
        setExportPath,
        setBackups,
        lexicons,
        lexiconHook,
    } = options;

    const buildProjectPayload = useCallback((): LoxarProject => {
        return {
            version: LOXAR_PROJECT_VERSION,
            conlangName: activeMetadata?.conlangName || activeLexiconName || 'Léxico sin nombre',
            mainLanguage: activeMetadata?.mainLanguage || 'Español',
            updatedAt: new Date().toISOString(),
            lexicons,
            grammar: activeGrammar,
            generativeProfile: activeProfile,
            neographyProfile: lexiconHook.activeNeographyProfile,
            inflectionProfile: lexiconHook.activeInflectionProfile,
            corpus: lexiconHook.activeCorpus,
            customFunctions: activeCustomFunctions,
            settings: {
                themeId,
                soundsEnabled: true,
                autoBackupEnabled: !!exportPath,
                autoBackupMinutes: 15,
            },
            session: {
                activeTab,
                activeProfile: activeProfile ? activeProfile.sampleText.slice(0, 20) : null,
                tourCompleted: sessionCacheData?.tourCompleted,
            },
            canvas: canvasState,
        };
    }, [activeLexiconName, activeMetadata, lexicons, activeGrammar, activeProfile, activeCustomFunctions, themeId, exportPath, activeTab, sessionCacheData, canvasState, lexiconHook]);

    const writeProjectToPath = useCallback(async (path: string, payload: LoxarProject) => {
        const content = projectToJson(payload);
        await writeTextFile(path, content);
        setProjectLastSaved(new Date());
        setIsProjectDirty(false);
    }, [setProjectLastSaved, setIsProjectDirty]);

    const pickProjectPath = useCallback(async (defaultPath: string): Promise<string | null> => {
        try {
            const result = await save({ filters: [{ name: 'LOXAR Project', extensions: ['loxar'] }], defaultPath });
            return typeof result === 'string' && result ? result : null;
        } catch (e) {
            showNotification(`No se pudo seleccionar la ubicación del proyecto: ${e instanceof Error ? e.message : 'error desconocido'}`, 'error');
            return null;
        }
    }, [showNotification]);

    const tryWriteProject = useCallback(async (path: string, payload: LoxarProject): Promise<boolean> => {
        try {
            await writeProjectToPath(path, payload);
            return true;
        } catch (e) {
            showNotification(`No se pudo guardar el proyecto: ${e instanceof Error ? e.message : 'error desconocido'}`, 'error');
            return false;
        }
    }, [writeProjectToPath, showNotification]);

    /**
     * Persistencia de la ruta del proyecto. Antes los handlers escribían el
     * cache con `.catch(console.error)` y anunciaban éxito sin esperar la
     * escritura: ante un fallo de cuota o permisos la ruta se perdía al
     * reabrir la app mientras la UI decía que todo había salido bien.
     */
    const persistProjectSession = useCallback(async (path: string): Promise<boolean> => {
        try {
            await saveSessionCache({ projectPath: path, activeTab });
            return true;
        } catch (e) {
            showNotification(
                `La ruta del proyecto no se pudo guardar en la sesión: ${e instanceof Error ? e.message : 'error desconocido'}`,
                'error',
            );
            return false;
        }
    }, [activeTab, showNotification]);

    /**
     * Aplica un proyecto al estado. Los errores se propagan: antes se tragaban
     * con `console.error` y los callers anunciaban "Proyecto abierto" aunque la
     * restauración hubiera fallado a mitad de camino.
     */
    /**
     * `parsed` evita una segunda lectura del mismo archivo: `handleOpenProject`
     * ya lo leyó y validó, y releerlo permitía un cambio de contenido entre
     * la validación y la restauración (TOCTOU) o un fallo de I/O posterior.
     */
    const restoreProjectFromPath = useCallback(async (path: string, parsed?: LoxarProject) => {
        const project = parsed ?? projectFromJson(await readTextFile(path));
        if (!isLoxarProject(project)) throw new Error('El archivo no es un proyecto LOXAR válido.');
        if (project.lexicons) {
            Object.entries(project.lexicons).forEach(([name, data]) => {
                lexiconHook.upsertLexiconData(name, data);
            });
        }
        if (project.grammar) lexiconHook.updateGrammarManifest(project.grammar);
        if (project.generativeProfile) lexiconHook.updateGenerativeProfile(project.generativeProfile);
        if (project.neographyProfile) lexiconHook.updateNeographyProfile(project.neographyProfile);
        if (project.inflectionProfile) lexiconHook.updateInflectionProfile(project.inflectionProfile);
        if (project.corpus?.length) lexiconHook.updateCorpus(project.corpus);
        if (project.customFunctions?.length) {
            project.customFunctions.forEach(fn => lexiconHook.addCustomFunction(fn));
        }
        if (project.session?.activeTab) setActiveTab(project.session.activeTab as AppTabId);
        // El canvas siempre se toma del proyecto restaurado: si el archivo no
        // trae canvas, se limpia; nunca se conserva el canvas del proyecto previo.
        setCanvasState({ nodes: project.canvas?.nodes ?? [], edges: project.canvas?.edges ?? [] });
    }, [lexiconHook, setActiveTab, setCanvasState]);

    const handleNewProject = useCallback(async () => {
        // LISTÓN: zero window.prompt — default name instead of prompting
        const name = 'Nuevo Proyecto';
        const proceed = async () => {
            const selected = await pickProjectPath(`${name.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'proyecto'}.loxar`);
            if (!selected) return;
            if (!(await tryWriteProject(selected, createEmptyProject(name, 'Español')))) return;
            if (!(await persistProjectSession(selected))) return;
            setProjectPath(selected);
            setCanvasState({ nodes: [], edges: [] });
            showNotification(`Proyecto "${name}" creado.`, 'success');
        };
        if (isProjectDirty) {
            requestProjectConfirm({
                title: 'Crear nuevo proyecto con cambios sin guardar',
                description: 'Tenés cambios sin guardar en el proyecto actual. ¿Crear un nuevo proyecto de todos modos?',
                confirmLabel: 'Crear igualmente',
                onConfirm: proceed,
            });
            return;
        }
        await proceed();
    }, [isProjectDirty, pickProjectPath, tryWriteProject, setProjectPath, setCanvasState, activeTab, showNotification]);

    const handleOpenProject = useCallback(async () => {
        const proceed = async () => {
            try {
                const selected = await open({ multiple: false, filters: [{ name: 'LOXAR Project', extensions: ['loxar'] }] });
                if (typeof selected !== 'string' || !selected) return;
                const raw = await readTextFile(selected);
                const project = projectFromJson(raw);
                if (!isLoxarProject(project)) throw new Error('El archivo no es un proyecto LOXAR válido.');
                await restoreProjectFromPath(selected, project);
                if (!(await persistProjectSession(selected))) return;
                setProjectPath(selected);
                setIsProjectDirty(false);
                setProjectLastSaved(new Date());
                showNotification(`Proyecto "${project.conlangName}" abierto.`, 'success');
            } catch (e) {
                showNotification(e instanceof Error ? e.message : 'No se pudo abrir el proyecto.', 'error');
            }
        };
        if (isProjectDirty) {
            requestProjectConfirm({
                title: 'Abrir otro proyecto con cambios sin guardar',
                description: 'Tenés cambios sin guardar en el proyecto actual. ¿Abrir otro proyecto de todos modos?',
                confirmLabel: 'Abrir igualmente',
                onConfirm: proceed,
            });
            return;
        }
        await proceed();
    }, [isProjectDirty, restoreProjectFromPath, setCanvasState, setProjectPath, setIsProjectDirty, setProjectLastSaved, activeTab, showNotification]);

    const handleSaveProject = useCallback(async () => {
        if (!projectPath) {
            const selected = await pickProjectPath(`${activeMetadata?.conlangName || 'proyecto'}.loxar`);
            if (!selected) return;
            if (!(await tryWriteProject(selected, buildProjectPayload()))) return;
            if (!(await persistProjectSession(selected))) return;
            setProjectPath(selected);
            showNotification('Proyecto guardado.', 'success');
            return;
        }
        if (!(await tryWriteProject(projectPath, buildProjectPayload()))) return;
        if (!(await persistProjectSession(projectPath))) return;
        showNotification('Cambios guardados en el proyecto.', 'success');
    }, [projectPath, pickProjectPath, tryWriteProject, buildProjectPayload, activeMetadata?.conlangName, activeTab, setProjectPath, showNotification]);

    const handleSaveProjectAs = useCallback(async () => {
        const selected = await pickProjectPath(`${activeMetadata?.conlangName || 'proyecto'}.loxar`);
        if (!selected) return;
        if (!(await tryWriteProject(selected, buildProjectPayload()))) return;
        if (!(await persistProjectSession(selected))) return;
        setProjectPath(selected);
        showNotification('Proyecto guardado como.', 'success');
    }, [pickProjectPath, tryWriteProject, buildProjectPayload, activeMetadata?.conlangName, activeTab, setProjectPath, showNotification]);

    const handleFileExport = useCallback(async (format: ExportFormat) => {
        if (!exportPath || !activeLexiconName) {
            showNotification("Establece una carpeta de exportación primero.", "error"); return;
        }
        setIsLoading(true); setLoadingMessage(`Exportando a ${EXPORT_FORMAT_LABELS[format]}...`);
        try {
            const { fileName, content } = buildLexiconExport(format, {
                lexiconName: activeLexiconName,
                metadata: activeMetadata,
                entries: activeLexicon,
            });
            const { success, error } = await window.loxarBridge.exportFile({ filePath: `${exportPath}/${fileName}`, content });
            if (success) showNotification(`¡Éxito! Léxico exportado a ${fileName}`, 'success');
            else showNotification(`Error de exportación: ${error}`, 'error');
        } catch (e) {
            showNotification(`Error: ${e instanceof Error ? e.message : "Ocurrió un error desconocido."}`, 'error');
        }
        finally { setIsLoading(false); }
    }, [activeLexicon, activeLexiconName, activeMetadata, exportPath, showNotification, setIsLoading, setLoadingMessage]);

    const handleSetExportPath = useCallback(async () => {
        try {
            const path = await window.loxarBridge.getDirectoryPath();
            if (!path) return;
            // La ruta sólo es efectiva si sobrevive al cache: un rejection con
            // .catch(console.error) anunciaba éxito y la carpeta se perdía al
            // reabrir la app. No fijar el estado ni notificar guardado si falla.
            try {
                await saveSessionCache({ exportPath: path, activeTab });
            } catch (e) {
                showNotification(`No se pudo guardar la carpeta de exportación en "${path}": ${getErrorMessage(e)}`, 'error');
                return;
            }
            setExportPath(path);
            showNotification('Carpeta de exportación establecida.', 'success');
        } catch (e) {
            showNotification(`No se pudo seleccionar la carpeta de exportación: ${getErrorMessage(e)}`, 'error');
        }
    }, [showNotification, activeTab, setExportPath]);

    const [pendingProjectConfirm, setPendingProjectConfirm] = useState<ProjectConfirmRequest | null>(null);

    const requestProjectConfirm = useCallback((request: ProjectConfirmRequest) => {
        setPendingProjectConfirm(request);
    }, []);

    const confirmProjectAction = useCallback(() => {
        const request = pendingProjectConfirm;
        if (!request) return;
        setPendingProjectConfirm(null);
        try {
            request.onConfirm();
        } catch (e) {
            showNotification(`No se pudo completar la acción: ${e instanceof Error ? e.message : 'error desconocido'}`, 'error');
        }
    }, [pendingProjectConfirm, showNotification]);

    const cancelProjectAction = useCallback(() => setPendingProjectConfirm(null), []);

    const markProjectDirty = useCallback(() => setIsProjectDirty(true), [setIsProjectDirty]);

    const handleSaveChanges = useCallback(async () => {
        const lexiconSaved = lexiconHook.saveChanges();
        if (projectPath && !(await tryWriteProject(projectPath, buildProjectPayload()))) return;
        if (lexiconSaved) showNotification("Cambios guardados.", 'success');
        if (exportPath && activeLexiconName && lexicons[activeLexiconName]) {
            const date = new Date().toISOString().replace(/:/g, '-');
            const safeName = activeLexiconName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
            const backupPath = `${exportPath}/backup_${safeName}_${date}.json`;
            const content = JSON.stringify(lexicons[activeLexiconName]);
            window.loxarBridge.saveBackup({ backupPath, content })
                .then(({ success }) => {
                    if (success) {
                        showNotification(`Copia de seguridad de ${safeName} creada.`, "success");
                        window.loxarBridge.listBackups(exportPath).then(setBackups);
                    }
                }).catch(e => console.error("Auto-backup failed", e));
        }
    }, [lexiconHook, showNotification, exportPath, activeLexiconName, lexicons, projectPath, buildProjectPayload, tryWriteProject, setBackups]);

    return {
        buildProjectPayload,
        writeProjectToPath,
        handleNewProject,
        handleOpenProject,
        handleSaveProject,
        handleSaveProjectAs,
        restoreProjectFromPath,
        handleFileExport,
        handleSetExportPath,
        handleSaveChanges,
        markProjectDirty,
        pendingProjectConfirm,
        requestProjectConfirm,
        confirmProjectAction,
        cancelProjectAction,
    };
}
