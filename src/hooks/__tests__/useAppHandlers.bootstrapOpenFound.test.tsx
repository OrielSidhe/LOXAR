/**
 * useAppHandlers.bootstrapOpenFound.test.tsx — contrato del botón «abrir»
 * de un proyecto listado en el bootstrap.
 *
 * Regresión: `setShowProjectBootstrap(false)` estaba en un `finally`, así que
 * un proyecto inválido/ilegible cerraba el modal y dejaba al usuario sin forma
 * de elegir otro en la misma sesión. Ahora el bootstrap solo se cierra cuando
 * `restoreProjectFromPath` confirmó la apertura.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.bootstrapImportLocal.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { saveSessionCache } from '../../services/sessionCache';
import { useAppHandlers, type UseAppHandlersOptions } from '../useAppHandlers';

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock('../useLexicon', () => ({ useLexicon: vi.fn() }));
vi.mock('../../services/sqlStorage', () => ({ listLexiconNames: vi.fn(), loadLexicon: vi.fn() }));
vi.mock('../../services/sessionCache', () => ({
  loadSessionCache: vi.fn(() => null),
  saveSessionCache: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../services/audioService', () => ({ audioService: { playStartup: vi.fn() } }));
vi.mock('../../services/geminiService', () => ({ normalizeText: (value: string) => value }));
vi.mock('../../services/inflectionService', () => ({
  filterParadigmsForFunction: vi.fn(() => []),
  generateInflectedForms: vi.fn(() => []),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };
type Handlers = ReturnType<typeof useAppHandlers>;

const notifications: Notification[] = [];
const saveSessionCacheMock = vi.mocked(saveSessionCache);
const restoreProjectFromPathSpy = vi.fn(() => Promise.resolve());
const setShowProjectBootstrapSpy = vi.fn();
const setProjectPathSpy = vi.fn();
const setIsProjectDirtySpy = vi.fn();

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    lexiconNames: [],
    addWord: vi.fn(),
    createNewLexicon: vi.fn(),
    renameLexicon: vi.fn(),
    deleteLexicon: vi.fn(),
    saveChanges: vi.fn(),
    upsertLexiconData: vi.fn(),
    updateGrammarManifest: vi.fn(),
    updateGenerativeProfile: vi.fn(),
    updateNeographyProfile: vi.fn(),
    updateInflectionProfile: vi.fn(),
    updateCorpus: vi.fn(),
    addCustomFunction: vi.fn(),
    startImportProcess: vi.fn(),
    updateActiveLexicon: vi.fn(),
    activeNeographyProfile: {},
    activeInflectionProfile: {},
    activeCorpus: [],
  } as unknown as UseAppHandlersOptions['lexiconHook'],
  restoreProjectFromPath: restoreProjectFromPathSpy,
  writeProjectToPath: vi.fn(() => Promise.resolve()),
  handleNewProject: vi.fn(),
  handleOpenProject: vi.fn(),
  setShowProjectBootstrap: setShowProjectBootstrapSpy,
  setBootstrapDismissed: vi.fn(),
  setProjectPath: setProjectPathSpy,
  setIsProjectDirty: setIsProjectDirtySpy,
  setActiveTab: vi.fn(),
  setShowWelcome: vi.fn(),
  setIsTourActive: vi.fn(),
  openModal: vi.fn(),
  setCurrentTourSteps: vi.fn(),
  setActiveToolView: vi.fn(),
  setIncompleteIndex: vi.fn(),
  setEditorMode: vi.fn(),
  setSearchTerm: vi.fn(),
  setSelectedIds: vi.fn(),
  setLoadingMessage: vi.fn(),
  setIsLoading: vi.fn(),
  setEntryToEditInModal: vi.fn(),
  setEntryToInflect: vi.fn(),
  setAiStatus: vi.fn(),
  setAiProgress: vi.fn(),
  activeTab: 'dashboard',
  exportPath: null,
  isDirty: false,
  activeLexiconName: null,
  sessionCacheData: null,
  generationModes: [],
  activeLexicon: [],
  activeGrammar: {},
  activeMetadata: null,
  activeCustomFunctions: [],
  incompleteEntries: [],
  selectedIds: new Set<string>(),
  showNotification: (message, type) => { notifications.push({ message, type: type ?? 'error' }); },
});

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];
let latest: Handlers | null = null;
const Probe = () => {
  latest = useAppHandlers(buildOptions());
  return <div />;
};

const render = (): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

const openFound = async (path: string): Promise<void> => {
  await act(async () => { await latest!.handleBootstrapOpenFound(path); });
};

beforeEach(() => {
  notifications.length = 0;
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  restoreProjectFromPathSpy.mockReset();
  restoreProjectFromPathSpy.mockResolvedValue(undefined);
  setShowProjectBootstrapSpy.mockClear();
  setProjectPathSpy.mockClear();
  setIsProjectDirtySpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleBootstrapOpenFound', () => {
  it('cierra el bootstrap y fija la ruta solo cuando la apertura se confirma', async () => {
    const path = 'C:/tmp/proyecto-valido.loxar';
    render();

    await openFound(path);

    expect(restoreProjectFromPathSpy).toHaveBeenCalledWith(path);
    expect(setProjectPathSpy).toHaveBeenCalledWith(path);
    expect(setIsProjectDirtySpy).toHaveBeenCalledWith(false);
    expect(saveSessionCacheMock).toHaveBeenCalledWith({ projectPath: path, activeTab: 'dashboard' });
    expect(setShowProjectBootstrapSpy).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([{ message: 'Proyecto abierto.', type: 'success' }]);
  });

  it('mantiene el bootstrap abierto y no fija ruta si el proyecto es inválido', async () => {
    const path = 'C:/tmp/proyecto-invalido.loxar';
    restoreProjectFromPathSpy.mockRejectedValueOnce(new Error('El archivo no es un proyecto LOXAR válido.'));
    render();

    await openFound(path);

    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'El archivo no es un proyecto LOXAR válido.', type: 'error' },
    ]);
  });

  it('notifica un motivo genérico ante un rechazo sin Error y tampoco cierra', async () => {
    restoreProjectFromPathSpy.mockRejectedValueOnce('fallo de lectura');
    render();

    await openFound('C:/tmp/ilegible.loxar');

    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo abrir el proyecto.', type: 'error' },
    ]);
  });

  it('no fija ruta ni anuncia éxito si falla la persistencia de la sesión', async () => {
    const path = 'C:/tmp/proyecto-sin-cache.loxar';
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    await openFound(path);

    expect(restoreProjectFromPathSpy).toHaveBeenCalledWith(path);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: cuota excedida', type: 'error' },
    ]);
  });

});
