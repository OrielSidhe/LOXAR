/**
 * useAppHandlers.bootstrapImportLocal.test.tsx — contrato del botón visible
 * «Importar datos locales» del bootstrap de proyecto.
 *
 * Regresión: `save()` se llamaba fuera del `try`, de modo que un rechazo del
 * diálogo Tauri producía un `unhandledrejection` sin notificación y, además,
 * el bootstrap ya se había cerrado. Ahora el fallo se notifica como error y
 * el modal sólo se cierra cuando hay una ruta válida.
 *
 * Environment: jsdom manual (mismo patrón que `useProjectOperations.saveChanges.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { save as saveDialog } from '@tauri-apps/plugin-dialog';
import { listLexiconNames, loadLexicon } from '../../services/sqlStorage';
import { saveSessionCache } from '../../services/sessionCache';
import { useAppHandlers, type UseAppHandlersOptions } from '../useAppHandlers';
import type { LexiconData } from '../../types';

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
const saveDialogMock = vi.mocked(saveDialog);
const listLexiconNamesMock = vi.mocked(listLexiconNames);
const loadLexiconMock = vi.mocked(loadLexicon);
const saveSessionCacheMock = vi.mocked(saveSessionCache);
const restoreProjectFromPathSpy = vi.fn(() => Promise.resolve());
const writeProjectToPathSpy = vi.fn(() => Promise.resolve());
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
  writeProjectToPath: writeProjectToPathSpy,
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

const importLocal = async (): Promise<void> => {
  await act(async () => { await latest!.handleBootstrapImportLocal(); });
};

beforeEach(() => {
  notifications.length = 0;
  saveDialogMock.mockReset();
  listLexiconNamesMock.mockReset();
  loadLexiconMock.mockReset();
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  restoreProjectFromPathSpy.mockClear();
  writeProjectToPathSpy.mockClear();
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

describe('handleBootstrapImportLocal', () => {
  it('notifica el fallo del diálogo sin cerrar el bootstrap ni escribir nada', async () => {
    saveDialogMock.mockRejectedValueOnce(new Error('permiso denegado'));
    render();

    await importLocal();

    expect(notifications).toEqual([
      { message: 'No se pudo seleccionar la ubicación del proyecto: permiso denegado', type: 'error' },
    ]);
    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(writeProjectToPathSpy).not.toHaveBeenCalled();
    expect(restoreProjectFromPathSpy).not.toHaveBeenCalled();
  });

  it('cancelar el diálogo no notifica ni altera el estado', async () => {
    saveDialogMock.mockResolvedValueOnce(null);
    render();

    await importLocal();

    expect(notifications).toEqual([]);
    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(listLexiconNamesMock).not.toHaveBeenCalled();
    expect(writeProjectToPathSpy).not.toHaveBeenCalled();
  });

  it('con una ruta válida importa los léxicos y anuncia éxito', async () => {
    const project = 'C:/tmp/importado.loxar';
    const data = { entries: [] } as unknown as LexiconData;
    saveDialogMock.mockResolvedValueOnce(project);
    listLexiconNamesMock.mockResolvedValueOnce(['L1']);
    loadLexiconMock.mockResolvedValueOnce(data);
    render();

    await importLocal();

    expect(setShowProjectBootstrapSpy).toHaveBeenCalledTimes(1);
    expect(setShowProjectBootstrapSpy).toHaveBeenCalledWith(false);
    expect(writeProjectToPathSpy).toHaveBeenCalledWith(
      project,
      expect.objectContaining({ lexicons: expect.objectContaining({ L1: data }) }),
    );
    expect(restoreProjectFromPathSpy).toHaveBeenCalledWith(project);
    expect(setProjectPathSpy).toHaveBeenCalledWith(project);
    expect(setIsProjectDirtySpy).toHaveBeenCalledWith(false);
    expect(notifications).toEqual([
      { message: 'Proyecto creado con 1 léxico(s) importado(s).', type: 'success' },
    ]);
  });

  it('no anuncia éxito ni fija ruta si falla la persistencia de la sesión', async () => {
    const project = 'C:/tmp/importado-sin-cache.loxar';
    const data = { entries: [] } as unknown as LexiconData;
    saveDialogMock.mockResolvedValueOnce(project);
    listLexiconNamesMock.mockResolvedValueOnce(['L1']);
    loadLexiconMock.mockResolvedValueOnce(data);
    saveSessionCacheMock.mockRejectedValueOnce(new Error('disco lleno'));
    render();

    await importLocal();

    expect(writeProjectToPathSpy).toHaveBeenCalled();
    expect(restoreProjectFromPathSpy).toHaveBeenCalledWith(project);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: disco lleno', type: 'error' },
    ]);
  });


  it('mantiene el bootstrap abierto si falla la escritura del proyecto', async () => {
    const project = 'C:/tmp/importado-sin-escritura.loxar';
    const data = { entries: [] } as unknown as LexiconData;
    saveDialogMock.mockResolvedValueOnce(project);
    listLexiconNamesMock.mockResolvedValueOnce(['L1']);
    loadLexiconMock.mockResolvedValueOnce(data);
    writeProjectToPathSpy.mockRejectedValueOnce(new Error('sin espacio'));
    render();

    await importLocal();

    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'sin espacio', type: 'error' },
    ]);
  });

  it('mantiene el bootstrap abierto si falla la restauracion del proyecto', async () => {
    const project = 'C:/tmp/importado-invalido.loxar';
    const data = { entries: [] } as unknown as LexiconData;
    saveDialogMock.mockResolvedValueOnce(project);
    listLexiconNamesMock.mockResolvedValueOnce(['L1']);
    loadLexiconMock.mockResolvedValueOnce(data);
    restoreProjectFromPathSpy.mockRejectedValueOnce(new Error('archivo invalido'));
    render();

    await importLocal();

    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'archivo invalido', type: 'error' },
    ]);
  });
});
