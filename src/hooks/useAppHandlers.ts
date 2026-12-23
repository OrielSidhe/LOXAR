import { useCallback, useState } from 'react';
import { useLexicon } from './useLexicon';
import { LexiconEntry, MissingWord, FunctionOperation, HyphenOperation, GenerationMode, GrammarManifest, LexiconMetadata } from '../types';
import type { AppTabId } from '../utils/appTabs';
import type { AppModalId } from '../utils/wizardActionsModel';
import { LoxarProject } from '../services/projectFile';
import { listLexiconNames, loadLexicon } from '../services/sqlStorage';
import { loadSessionCache, saveSessionCache } from '../services/sessionCache';
import { createEmptyProject } from '../services/projectFile';
import { audioService } from '../services/audioService';
import { open, save } from '@tauri-apps/plugin-dialog';
import type { TourStep } from '../data/tourSteps';
import { resolveTourSteps } from '../utils/tourStepsModel';
import { normalizeText } from '../services/geminiService';
import type { SoundChangeBatchResult } from '../services/soundChanger';
import { filterParadigmsForFunction, generateInflectedForms } from '../services/inflectionService';
import type { InflectedParadigmResult } from '../services/inflectionService';

/**
 * Confirmación explícita para acciones irreversibles sin entidad nominable
 * (reiniciar la app, restaurar una copia, salir con cambios sin guardar).
 * `window.confirm` no es un diálogo fiable en el webview de Tauri: el hook
 * sólo pide el modal y la acción se ejecuta únicamente al confirmar.
 */
export interface GlobalConfirmRequest {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
}

export interface UseAppHandlersOptions {
  lexiconHook: ReturnType<typeof useLexicon>;

  restoreProjectFromPath: (path: string) => Promise<void>;
  writeProjectToPath: (path: string, project: LoxarProject) => Promise<void>;
  handleNewProject: () => void;
  handleOpenProject: () => void;

  setShowProjectBootstrap: React.Dispatch<React.SetStateAction<boolean>>;
  setBootstrapDismissed: React.Dispatch<React.SetStateAction<boolean>>;
  setProjectPath: React.Dispatch<React.SetStateAction<string | null>>;
  setIsProjectDirty: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveTab: React.Dispatch<React.SetStateAction<AppTabId>>;
  setShowWelcome: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTourActive: React.Dispatch<React.SetStateAction<boolean>>;
  openModal: (modal: AppModalId) => void;
  setCurrentTourSteps: React.Dispatch<React.SetStateAction<TourStep[]>>;
  setActiveToolView: React.Dispatch<React.SetStateAction<'dashboard' | 'interlinear-gloss' | 'sound-change'>>;
  setIncompleteIndex: React.Dispatch<React.SetStateAction<number>>;
  setEditorMode: React.Dispatch<React.SetStateAction<'add' | 'complete'>>;
  setSearchTerm: React.Dispatch<React.SetStateAction<string>>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  setLoadingMessage: React.Dispatch<React.SetStateAction<string>>;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  setEntryToEditInModal: React.Dispatch<React.SetStateAction<LexiconEntry | null>>;
  setEntryToInflect: React.Dispatch<React.SetStateAction<LexiconEntry | null>>;
  setAiStatus: React.Dispatch<React.SetStateAction<'idle' | 'working' | 'complete' | 'error'>>;
  setAiProgress: React.Dispatch<React.SetStateAction<{ processed: number; total: number } | null>>;

  activeTab: AppTabId;
  exportPath: string | null;
  isDirty: boolean;
  activeLexiconName: string | null;
  sessionCacheData: { tourCompleted?: boolean } | null;
  generationModes: GenerationMode[];
  activeLexicon: LexiconEntry[];
  activeGrammar: GrammarManifest;
  activeMetadata: LexiconMetadata | null;
  activeCustomFunctions: string[];
  incompleteEntries: LexiconEntry[];
  selectedIds: Set<string>;

  showNotification: (message: string, type?: 'success' | 'error') => void;
}

export interface UseAppHandlersResult {
  handleOpenModal: (modal: AppModalId) => void;
  handleCloseModal: () => void;
  handleCreateNewLexicon: () => void;
  handleContinueToDashboard: () => void;
  handleConfirmCreateLexicon: (name: string, language: string) => boolean;
  handleRenameLexicon: (oldName: string, newName: string) => void;
  handleDeleteLexicon: (name: string) => void;
  pendingDeleteLexicon: string | null;
  confirmDeleteLexicon: () => void;
  cancelDeleteLexicon: () => void;
  pendingBatchDelete: { ids: string[]; labels: string[] } | null;
    confirmBatchDelete: () => void;
    cancelBatchDelete: () => void;
    pendingGlobalConfirm: GlobalConfirmRequest | null;
    confirmGlobalAction: () => void;
    cancelGlobalAction: () => void;
    handleQuit: () => void;
    handleResetApp: () => void;
    handleRestoreBackup: (fileName: string) => void;
  handleStartTour: () => void;
  onTourEnd: () => Promise<void>;
  handleOpenInterlinearGloss: () => void;
  handleOpenSoundChangeWorkbench: () => void;
  handleApplySoundChangeBatch: (entries: LexiconEntry[], result: SoundChangeBatchResult) => void;
  handleBackToToolDashboard: () => void;
  handleBootstrapOpenFound: (p: string) => Promise<void>;
  handleBootstrapCreate: () => void;
  handleBootstrapOpenOther: () => void;
  handleBootstrapDismiss: () => Promise<void>;
  handleBootstrapImportLocal: () => Promise<void>;
  handleWidgetAddWord: (word: string) => void;
  handleWidgetAddInflection: (payload: { word: string; originalMeaning: string; formName: string }) => void;
  handleWidgetSearch: (term: string) => LexiconEntry | null;
  handleInflectRequest: (entry: LexiconEntry) => InflectedParadigmResult[];
  handleLookupForCompletion: (term: string) => void;
  handleManageFunctions: (ops: FunctionOperation[]) => void;
  handleManageHyphens: (op: HyphenOperation) => void;
  handleToggleSelectAll: (ids: string[]) => void;
  handleAddLexicalException: (entryId: string, featureKey: string, surfaceForm: string) => void;
  handleToggleSelection: (id: string) => void;
  handleBatchDelete: () => void;
  handleBatchChangeFunction: (newFunction: string) => void;
  handleNavigateIncomplete: (dir: 'prev' | 'next') => void;
  handleExportGrammar: () => void;
  handleAiCompleteFunctions: (listName: string, successMessage?: string) => Promise<void>;
  handleAiFillMissing: (listName: string, successMessage?: string) => Promise<void>;
}

export const useAppHandlers = (options: UseAppHandlersOptions): UseAppHandlersResult => {
  const {
    lexiconHook,
    restoreProjectFromPath,
    writeProjectToPath,
    handleNewProject,
    handleOpenProject,
    setShowProjectBootstrap,
    setBootstrapDismissed,
    setProjectPath,
    setIsProjectDirty,
    setActiveTab,
    setShowWelcome,
    setIsTourActive,
    openModal,
    setCurrentTourSteps,
    setActiveToolView,
    setIncompleteIndex,
    setEditorMode,
    setSearchTerm,
    setSelectedIds,
    setLoadingMessage,
    setIsLoading,
    setEntryToEditInModal,
    setEntryToInflect,
    activeTab,
    exportPath,
    isDirty,
    activeLexiconName,
    sessionCacheData,
    generationModes,
    activeLexicon,
    activeGrammar,
    activeMetadata,
    activeCustomFunctions,
    incompleteEntries,
    selectedIds,
    showNotification,
    setAiStatus,
    setAiProgress,
  } = options;

  const handleOpenModal = useCallback((modal: AppModalId) => openModal(modal), [openModal]);
  const handleCloseModal = useCallback(() => openModal('none'), [openModal]);

  const handleCreateNewLexicon = useCallback(() => {
    setShowWelcome(false);
    openModal('create_lexicon');
  }, [openModal, setShowWelcome]);

  const handleContinueToDashboard = useCallback(() => {
    // La bienvenida es un overlay `fixed inset-0 z-50`: debe desmontarse antes de
    // ofrecer el dashboard, si no queda apilada sobre modales del mismo nivel.
    setShowWelcome(false);
    audioService.playStartup();
  }, [setShowWelcome]);

  const handleConfirmCreateLexicon = useCallback((name: string, language: string) => {
    try {
      lexiconHook.createNewLexicon(name, language);
      audioService.playStartup();
      showNotification(`Léxico "${name}" creado exitosamente.`, 'success');
      openModal('none');
      setShowWelcome(false);

      const tourCompleted = sessionCacheData?.tourCompleted;
      const isFirstLexicon = lexiconHook.lexiconNames.length <= 1;
      if (isFirstLexicon && !tourCompleted) {
        setTimeout(() => setIsTourActive(true), 500);
      }
      return true;
    } catch (e) {
      showNotification(e instanceof Error ? e.message : "Ocurrió un error al crear el léxico.", 'error');
      // El nombre duplicado (u otro fallo) no debe cerrar el modal: el usuario
      // necesita conservar lo escrito para corregirlo y reintentar.
      return false;
    }
  }, [lexiconHook, showNotification, sessionCacheData, openModal, setShowWelcome, setIsTourActive]);

  const handleRenameLexicon = useCallback((oldName: string, newName: string) => {
    try {
      const renamed = lexiconHook.renameLexicon(oldName, newName);
      if (renamed) showNotification(`Léxico renombrado a "${newName}".`, 'success');
      else showNotification(`No se pudo renombrar "${oldName}". Revisá el nombre elegido.`, 'error');
    } catch (e) {
      showNotification(e instanceof Error ? e.message : "Ocurrió un error al renombrar el léxico.", 'error');
    }
  }, [lexiconHook, showNotification]);

  const [pendingDeleteLexicon, setPendingDeleteLexicon] = useState<string | null>(null);

    // El borrado ahora pasa por un modal con el nombre del conlang; `handleDeleteLexicon`
    // sólo lo solicita y no toca el almacenamiento hasta la confirmación.
    const handleDeleteLexicon = useCallback((name: string) => {
      setPendingDeleteLexicon(name);
    }, []);

    const confirmDeleteLexicon = useCallback(() => {
      if (!pendingDeleteLexicon) return;
      const name = pendingDeleteLexicon;
      setPendingDeleteLexicon(null);
      try {
        const deleted = lexiconHook.deleteLexicon(name);
        if (deleted) showNotification(`Léxico "${name}" eliminado.`, 'success');
        else showNotification(`No se pudo eliminar "${name}". Revisá el nombre elegido.`, 'error');
      } catch (e) {
        showNotification(e instanceof Error ? e.message : "Ocurrió un error al eliminar el léxico.", 'error');
      }
    }, [pendingDeleteLexicon, lexiconHook, showNotification]);

    const cancelDeleteLexicon = useCallback(() => setPendingDeleteLexicon(null), []);

  const [pendingBatchDelete, setPendingBatchDelete] = useState<{ ids: string[]; labels: string[] } | null>(null);

  // El borrado por lote pide confirmación explícita con las entradas afectadas:
  // `window.confirm` no es un diálogo fiable en el webview de Tauri. El hook sólo
  // solicita el modal; el almacenamiento se muta únicamente en `confirmBatchDelete`.
  const handleBatchDelete = useCallback(() => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const labels = ids.map(id => {
      const item = lexiconHook.activeLexicon.find(entry => entry.ID === id);
      return item?.Léxema?.[0] || item?.Raíz || '(entrada sin lexema)';
    });
    setPendingBatchDelete({ ids, labels });
  }, [selectedIds, lexiconHook]);

  const confirmBatchDelete = useCallback(() => {
    if (!pendingBatchDelete) return;
    const { ids } = pendingBatchDelete;
    setPendingBatchDelete(null);
    try {
      lexiconHook.deleteBatchWords(new Set(ids));
      setSelectedIds(new Set());
      showNotification(`${ids.length} ${ids.length === 1 ? 'entrada' : 'entradas'} eliminadas.`, 'success');
    } catch (e) {
      showNotification(e instanceof Error ? e.message : "Ocurrió un error al eliminar las entradas seleccionadas.", 'error');
    }
  }, [pendingBatchDelete, lexiconHook, setSelectedIds, showNotification]);

  const cancelBatchDelete = useCallback(() => setPendingBatchDelete(null), []);

    /**
       * Confirmación explícita para acciones irreversibles sin entidad nominable
       * (reiniciar la app, restaurar una copia, salir con cambios sin guardar).
       * `window.confirm` no es un diálogo fiable en el webview de Tauri: el hook
       * sólo pide el modal y la acción se ejecuta únicamente al confirmar.
       */
      const [pendingGlobalConfirm, setPendingGlobalConfirm] = useState<GlobalConfirmRequest | null>(null);

      const requestGlobalConfirm = useCallback((request: GlobalConfirmRequest) => {
        setPendingGlobalConfirm(request);
      }, []);

      const confirmGlobalAction = useCallback(() => {
        const request = pendingGlobalConfirm;
        if (!request) return;
        setPendingGlobalConfirm(null);
        try {
          const result = request.onConfirm();
          if (result instanceof Promise) {
            result.catch((e: unknown) => {
              showNotification(
                `No se pudo completar la acción: ${e instanceof Error ? e.message : 'error desconocido'}.`,
                'error',
              );
            });
          }
        } catch (e) {
          showNotification(
            `No se pudo completar la acción: ${e instanceof Error ? e.message : 'error desconocido'}.`,
            'error',
          );
        }
      }, [pendingGlobalConfirm, showNotification]);

        const cancelGlobalAction = useCallback(() => setPendingGlobalConfirm(null), []);

          const handleQuit = useCallback(() => {
            if (!isDirty) {
              window.loxarBridge.quitApp();
              return;
            }
            requestGlobalConfirm({
              title: 'Salir con cambios sin guardar',
              description: `Tenés cambios sin guardar en ${activeLexiconName ?? 'el léxico activo'}. Si salís, se perderán. Para guardarlos primero usá Guardar antes de salir.`,
              confirmLabel: 'Salir igualmente',
              onConfirm: () => {
                window.loxarBridge.quitApp();
              },
            });
          }, [isDirty, activeLexiconName, requestGlobalConfirm]);

          const resetApp = useCallback(async () => {
            try {
              localStorage.clear();
            } catch (e) {
              showNotification(`No se pudieron borrar los léxicos locales: ${e instanceof Error ? e.message : 'error desconocido'}. La app no se reinició.`, 'error');
              return;
            }

            try {
              await saveSessionCache({
                activeTab: 'dashboard',
                activeProfile: null,
                exportPath: null,
                projectPath: null,
                tourCompleted: false,
              });
            } catch (e) {
              showNotification(`No se pudo guardar el reinicio de la sesión: ${e instanceof Error ? e.message : 'error desconocido'}. La app no se recargó para no perder el cambio.`, 'error');
              return;
            }
            window.location.reload();
          }, [showNotification]);

          const handleResetApp = useCallback(() => {
            requestGlobalConfirm({
              title: 'Reiniciar la aplicación',
              description: `${isDirty ? 'Tenés cambios sin guardar que se perderán. ' : ''}Se borrarán todos los léxicos locales y la app se recargará. Esta acción no se puede deshacer.`,
              confirmLabel: 'Reiniciar y borrar todo',
              onConfirm: () => {
                void resetApp();
              },
            });
          }, [isDirty, requestGlobalConfirm, resetApp]);

          const handleRestoreBackup = useCallback((fileName: string) => {
            if (!exportPath) {
              showNotification('Establece una carpeta de exportación primero.', 'error');
              return;
            }
            requestGlobalConfirm({
              title: 'Restaurar esta copia',
              description: `Se cargará ${fileName} como léxico activo y se reemplazará el contenido actual. Los léxicos no guardados se perderán. La carpeta de copia es ${exportPath}.`,
              confirmLabel: 'Restaurar copia',
              onConfirm: () => {
                setIsLoading(true);
                setLoadingMessage('Restaurando copia...');
                const run = async () => {
                  try {
                    const normalizedPath = exportPath.replace(/\\/g, '/');
                    const content = await window.loxarBridge.readBackupFile(`${normalizedPath}/${fileName}`);
                    const result = await lexiconHook.startImportProcess(content);
                    if (!result?.completed) {
                      showNotification(result?.error || 'No se pudo restaurar: el archivo no contiene un léxico válido.', 'error');
                      return;
                    }
                    openModal('none');
                  } catch (e) {
                    showNotification(e instanceof Error ? e.message : "Ocurrió un error al restaurar la copia de seguridad.", 'error');
                  } finally {
                    setIsLoading(false);
                  }
                };
                void run();
              },
            });
          }, [exportPath, showNotification, lexiconHook, setIsLoading, setLoadingMessage, openModal, requestGlobalConfirm]);

  const handleStartTour = useCallback(() => {
    setCurrentTourSteps(resolveTourSteps(activeTab));
    setIsTourActive(true);
  }, [activeTab, setCurrentTourSteps]);

  const onTourEnd = useCallback(async () => {
    setIsTourActive(false);
    try {
      await saveSessionCache({ tourCompleted: true, activeTab });
    } catch (e) {
      showNotification(
        `No se pudo recordar que el recorrido ya se completó: ${e instanceof Error ? e.message : 'error desconocido'}`,
        'error',
      );
    }
  }, [activeTab, setIsTourActive, showNotification]);

  const handleOpenInterlinearGloss = useCallback(() => {
    setActiveToolView('interlinear-gloss');
  }, [setActiveToolView]);

  const handleOpenSoundChangeWorkbench = useCallback(() => {
    setActiveToolView('sound-change');
  }, [setActiveToolView]);

  /**
   * Persiste el resultado del lote de sound change en el lexicón activo.
   * Antes el workbench descartaba el lote (onApplyBatch no se cableaba).
   */
  const handleApplySoundChangeBatch = useCallback((entries: LexiconEntry[], result: SoundChangeBatchResult) => {
    if (!entries.length) {
      showNotification('No hay entradas en el léxico para aplicar cambios de sonido.', 'error');
      return;
    }
    lexiconHook.updateActiveLexicon({ entries });
    const changed = result.changedEntryIds.length;
    showNotification(
      changed > 0
        ? `Cambios de sonido aplicados a ${changed} ${changed === 1 ? 'entrada' : 'entradas'}.`
        : 'Las reglas no produjeron cambios en el léxico.',
      changed > 0 ? 'success' : 'error',
    );
  }, [lexiconHook, showNotification]);

  const handleBackToToolDashboard = useCallback(() => {
    setActiveToolView('dashboard');
  }, [setActiveToolView]);

  /**
   * Persiste la ruta del proyecto antes de anunciar éxito. Antes ambos
   * handlers del bootstrap escribían con `.catch(console.error)` y emitían el
   * toast de éxito sin esperar: un fallo de cuota o permisos perdía la ruta al
   * reabrir mientras la UI decía que el proyecto estaba guardado.
   */
  const persistBootstrapSession = useCallback(async (path: string): Promise<boolean> => {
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

  const handleBootstrapOpenFound = useCallback(async (p: string) => {
    try {
      await restoreProjectFromPath(p);
      if (!(await persistBootstrapSession(p))) return;
      setProjectPath(p);
      setIsProjectDirty(false);
      showNotification('Proyecto abierto.', 'success');
      setShowProjectBootstrap(false);
    } catch (e) {
      showNotification(e instanceof Error ? e.message : 'No se pudo abrir el proyecto.', 'error');
    }
  }, [restoreProjectFromPath, persistBootstrapSession, showNotification, setProjectPath, setIsProjectDirty, setShowProjectBootstrap]);

  const handleBootstrapCreate = useCallback(() => {
    setShowProjectBootstrap(false);
    handleNewProject();
  }, [setShowProjectBootstrap, handleNewProject]);

  const handleBootstrapOpenOther = useCallback(() => {
    setShowProjectBootstrap(false);
    handleOpenProject();
  }, [setShowProjectBootstrap, handleOpenProject]);

  /**
   * El aviso «Más tarde» solo se considera aceptado cuando la decisión se
   * persistió. Antes se marcaba y cerraba de forma optimista y el rechazo
   * de `saveSessionCache` se tragaba con `console.error`, así que el
   * bootstrap reaparecía en cada arranque aunque el usuario lo hubiera
   * descartado.
   */
  const handleBootstrapDismiss = useCallback(async () => {
    try {
      const cache = await loadSessionCache();
      await saveSessionCache({ ...cache, bootstrapDismissed: true });
    } catch (e) {
      showNotification(
        `No se pudo recordar tu elección: ${e instanceof Error ? e.message : 'error desconocido'}. El aviso volverá a aparecer al reabrir.`,
        'error',
      );
      return;
    }
    setShowProjectBootstrap(false);
    setBootstrapDismissed(true);
    showNotification('Tus datos se guardan solo en este equipo. Usá "Nuevo"/"Abrir Proyecto" para fijar una ubicación segura.', 'error');
  }, [setShowProjectBootstrap, setBootstrapDismissed, showNotification]);

  const handleBootstrapImportLocal = useCallback(async () => {
    // El diálogo puede rechazarse (permisos, Tauri no disponible, cancelación
    // forzada). Antes estaba fuera del `try`: el botón fallaba en silencio y
    // además cerraba el bootstrap antes de saber si había una ruta válida.
    let selected: string | null;
    try {
      selected = await save({
        filters: [{ name: 'LOXAR Project', extensions: ['loxar'] }],
        defaultPath: 'proyecto-importado.loxar',
      });
    } catch (e) {
      showNotification(
        `No se pudo seleccionar la ubicación del proyecto: ${e instanceof Error ? e.message : 'error desconocido'}`,
        'error',
      );
      return;
    }
    if (typeof selected !== 'string' || !selected) return;
    try {
      const names = await listLexiconNames();
      const project = createEmptyProject('Proyecto importado', 'Español');
      for (const name of names) {
        const data = await loadLexicon(name);
        if (data) project.lexicons[name] = data;
      }
      await writeProjectToPath(selected, project);
      await restoreProjectFromPath(selected);
      if (!(await persistBootstrapSession(selected))) return;
      setProjectPath(selected);
      setIsProjectDirty(false);
      showNotification(`Proyecto creado con ${names.length} léxico(s) importado(s).`, 'success');
      setShowProjectBootstrap(false);
    } catch (e) {
      showNotification(e instanceof Error ? e.message : 'No se pudo importar.', 'error');
    }
  }, [writeProjectToPath, restoreProjectFromPath, setProjectPath, setIsProjectDirty, showNotification, setShowProjectBootstrap, persistBootstrapSession]);

  const handleWidgetAddWord = useCallback((word: string) => {
    // saveChanges() posterior leía el state del render anterior y perdía
    // la entrada: addWordAndSave persiste y confirma en un solo paso.
    if (!activeLexiconName) {
      showNotification('No hay un léxico activo. Creá uno antes de agregar desde el widget.', 'error');
      return;
    }
    const saved = lexiconHook.addWordAndSave({
      Raíz: word, Léxema: [word], Categoría: 'sustantivo', Significado: ['[Pendiente]'], extraData: {},
    });
    if (saved) showNotification(`Palabra "${word}" añadida desde el Widget.`, 'success');
  }, [activeLexiconName, lexiconHook, showNotification]);

  const handleWidgetAddInflection = useCallback((payload: { word: string; originalMeaning: string; formName: string }) => {
    if (!activeLexiconName) {
      showNotification('No hay un léxico activo. Creá una flexión desde un léxico activo.', 'error');
      return;
    }
    const saved = lexiconHook.addWordAndSave({
      Raíz: payload.word, Léxema: [payload.word], Categoría: 'desconocida',
      Significado: [`${payload.formName} de ${payload.originalMeaning}`], extraData: {},
    });
    if (saved) showNotification(`Flexión "${payload.word}" añadida.`, 'success');
  }, [activeLexiconName, lexiconHook, showNotification]);

  const handleWidgetSearch = useCallback((term: string) => {
    if (!activeLexicon || !term || typeof term !== 'string') {
      return null;
    }
    const normalizedTerm = normalizeText(term.trim());
    if (!normalizedTerm) {
      return null;
    }
    return activeLexicon.find(entry =>
      entry.Significado.some(s => normalizeText(s).includes(normalizedTerm)) ||
      entry.Léxema.some(l => normalizeText(l).includes(normalizedTerm)) ||
      (entry.Raíz && normalizeText(entry.Raíz).includes(normalizedTerm))
    ) || null;
  }, [activeLexicon]);

  const handleInflectRequest = useCallback((entry: LexiconEntry) => {
    if (!entry || !lexiconHook.activeInflectionProfile) {
      return [];
    }
    const applicableParadigms = filterParadigmsForFunction(lexiconHook.activeInflectionProfile.paradigms || [], entry.Categoría);
    return applicableParadigms.map(paradigm => ({
      paradigmName: paradigm.name,
      forms: generateInflectedForms(entry, paradigm, lexiconHook.activeInflectionProfile)
    }));
  }, [lexiconHook.activeInflectionProfile]);

  const handleLookupForCompletion = useCallback((term: string) => {
    if (!term.trim()) return;
    const normalizedTerm = normalizeText(term);
    const found = activeLexicon.find(e =>
      e.Significado.some(s => normalizeText(s).includes(normalizedTerm)) ||
      (e.Raíz && normalizeText(e.Raíz).includes(normalizedTerm)) ||
      (e.Léxema && e.Léxema.some(l => normalizeText(l).includes(normalizedTerm)))
    );
    if (!found) {
      showNotification(`No se encontró ninguna entrada para "${term}".`, 'error');
      return;
    }
    const idx = incompleteEntries.findIndex(e => e.ID === found.ID);
    if (idx >= 0) {
      setEditorMode('complete');
      setIncompleteIndex(idx);
      setActiveTab('workbench');
    } else {
      showNotification(`"${term}" ya está completa. Mostrándola en el léxico.`, 'success');
      setSearchTerm(term);
      setActiveTab('table');
    }
  }, [activeLexicon, incompleteEntries, showNotification, setEditorMode, setIncompleteIndex, setActiveTab, setSearchTerm]);

  const handleManageFunctions = useCallback((ops: FunctionOperation[]) => {
    lexiconHook.manageFunctions(ops);
    handleCloseModal();
  }, [lexiconHook, handleCloseModal]);

  const handleManageHyphens = useCallback((op: HyphenOperation) => {
    lexiconHook.manageHyphens(op);
    handleCloseModal();
  }, [lexiconHook, handleCloseModal]);

  const handleToggleSelectAll = useCallback((ids: string[]) => {
    setSelectedIds(prev => {
      const currentOnPage = new Set(ids);
      const onPageSelected = new Set(Array.from(prev).filter(id => currentOnPage.has(id)));
      if (onPageSelected.size === ids.length) return new Set(Array.from(prev).filter(id => !currentOnPage.has(id)));
      else return new Set([...Array.from(prev), ...ids]);
    });
  }, [setSelectedIds]);

  const handleAddLexicalException = useCallback((entryId: string, featureKey: string, surfaceForm: string) => {
    const entry = lexiconHook.activeLexicon.find(e => e.ID === entryId);
    if (!entry) return;
    const updatedEntry: LexiconEntry = {
      ...entry,
      exceptions: [
        ...(entry.exceptions || []),
        { id: `lex_${Date.now()}`, featureKey, surfaceForm },
      ],
    };
    lexiconHook.editWord(entryId, updatedEntry);
  }, [lexiconHook]);

  const handleToggleSelection = useCallback((id: string) => {
    setSelectedIds(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }, [setSelectedIds]);

  const handleBatchChangeFunction = useCallback((newFunction: string) => {
    lexiconHook.batchUpdateFunction(selectedIds, newFunction);
    setSelectedIds(new Set());
  }, [selectedIds, lexiconHook, setSelectedIds]);

  const handleNavigateIncomplete = useCallback((dir: 'prev' | 'next') => {
    if (dir === 'prev') setIncompleteIndex(prev => Math.max(0, prev - 1));
    else setIncompleteIndex(prev => Math.min(incompleteEntries.length - 1, prev + 1));
  }, [incompleteEntries.length]);

  const handleExportGrammar = useCallback(async () => {
    if (!exportPath) {
      showNotification('Establece una carpeta de exportación primero.', 'error');
      return;
    }
    const manifest = activeGrammar;
    const safeName = (activeMetadata?.conlangName || 'gramatica').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const date = new Date().toISOString().split('T')[0];
    const fileName = `${safeName}_${date}.loxar-grammar.json`;
    const content = JSON.stringify(manifest, null, 2);
    try {
      const { success, error } = await window.loxarBridge.exportFile({ filePath: `${exportPath}/${fileName}`, content });
      if (success) showNotification(`Gramática exportada a ${fileName}`, 'success');
      else showNotification(`Error de exportación: ${error}`, 'error');
    } catch (e) {
      showNotification(`Error: ${e instanceof Error ? e.message : 'desconocido'}`, 'error');
    }
  }, [activeGrammar, activeMetadata, exportPath, showNotification]);

  const handleAiCompleteFunctions = useCallback(async (listName: string, successMessage = 'Funciones completadas') => {
    try {
      setAiStatus('working');
      setAiProgress(null);
      // El hook devuelve { count: 0 } cuando no hay léxico, no hay entradas o
      // ninguna entrada necesita categoría. Anunciar éxito en ese caso sería un
      // éxito falso: el botón pareciera haber trabajado sin hacer nada.
      const result = await lexiconHook.aiCompleteFunctions(activeCustomFunctions, (p, t) => setAiProgress({ processed: p, total: t }));
      const count = result?.count ?? 0;
      if (count === 0) {
        setAiStatus('error');
        setAiProgress(null);
        showNotification('No hay entradas pendientes de completar funciones con IA.', 'error');
        return;
      }
      setAiStatus('complete');
      showNotification(successMessage, 'success');
    } catch (e) {
      setAiStatus('error');
      setAiProgress(null);
      showNotification(`No se pudieron completar las funciones con IA: ${e instanceof Error ? e.message : 'error desconocido'}`, 'error');
    }
  }, [lexiconHook, activeCustomFunctions, showNotification, setAiStatus, setAiProgress]);

  const handleAiFillMissing = useCallback(async (listName: string, successMessage = 'Campos completados') => {
    try {
      setAiStatus('working');
      setAiProgress(null);
      const result = await lexiconHook.aiFillMissingFields((p, t) => setAiProgress({ processed: p, total: t }));
      // El hook devuelve { count: 0 } cuando no hay perfil generativo, no hay
      // entradas pendientes o falla el proveedor. Anunciar éxito en ese caso
      // sería un éxito falso, igual que en `handleAiCompleteFunctions`.
      const count = result?.count ?? 0;
      if (count === 0) {
        setAiStatus('error');
        setAiProgress(null);
        // El hook ya avisó del perfil incompleto o del fallo del proveedor;
        // sólo el no-op llega sin notificación previa.
        if (!result?.errorNotified) {
          showNotification('No hay campos pendientes de completar con IA.', 'error');
        }
        return;
      }
      setAiStatus('complete');
      showNotification(successMessage, 'success');
    } catch (e) {
      setAiStatus('error');
      setAiProgress(null);
      showNotification(`No se pudieron completar los campos con IA: ${e instanceof Error ? e.message : 'error desconocido'}`, 'error');
    }
  }, [lexiconHook, showNotification, setAiStatus, setAiProgress]);

  return {
    handleOpenModal,
    handleCloseModal,
    handleCreateNewLexicon,
    handleContinueToDashboard,
    handleConfirmCreateLexicon,
    handleRenameLexicon,
        handleDeleteLexicon,
        pendingDeleteLexicon,
        confirmDeleteLexicon,
        cancelDeleteLexicon,
    handleQuit,
    handleResetApp,
    handleRestoreBackup,
    handleStartTour,
    onTourEnd,
    handleOpenInterlinearGloss,
    handleOpenSoundChangeWorkbench,
    handleApplySoundChangeBatch,
    handleBackToToolDashboard,
    handleBootstrapOpenFound,
    handleBootstrapCreate,
    handleBootstrapOpenOther,
    handleBootstrapDismiss,
    handleBootstrapImportLocal,
    handleWidgetAddWord,
    handleWidgetAddInflection,
    handleWidgetSearch,
    handleInflectRequest,
    handleLookupForCompletion,
    handleManageFunctions,
    handleManageHyphens,
    handleToggleSelectAll,
    handleAddLexicalException,
    handleToggleSelection,
        handleBatchDelete,
            pendingBatchDelete,
            confirmBatchDelete,
            cancelBatchDelete,
            pendingGlobalConfirm,
            confirmGlobalAction,
            cancelGlobalAction,
            handleBatchChangeFunction,
        handleNavigateIncomplete,
        handleExportGrammar,
    handleAiCompleteFunctions,
    handleAiFillMissing,
  };
};
