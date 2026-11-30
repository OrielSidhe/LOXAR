/**
 * useAppHandlers.bootstrapDismiss.test.tsx — contrato del botón «Más tarde»
 * del bootstrap de proyecto.
 *
 * Regresión: `handleBootstrapDismiss` fijaba `bootstrapDismissed` y cerraba el
 * modal de forma optimista, y persistía el cache con
 * `loadSessionCache().then(...).catch(console.error)`. Un fallo de cuota o
 * permisos se tragaba en silencio: la elección «Más tarde» no se recordaba y
 * el bootstrap volvía a aparecer en cada arranque.
 *
 * Ahora la elección solo se cierra y se marca cuando la persistencia se
 * confirmó; ante un fallo se notifica el motivo y el modal sigue abierto.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.bootstrapOpenFound.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { loadSessionCache, saveSessionCache } from '../../services/sessionCache';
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
const loadSessionCacheMock = vi.mocked(loadSessionCache);
const saveSessionCacheMock = vi.mocked(saveSessionCache);
const setShowProjectBootstrapSpy = vi.fn();
const setBootstrapDismissedSpy = vi.fn();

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
  restoreProjectFromPath: vi.fn(() => Promise.resolve()),
  writeProjectToPath: vi.fn(() => Promise.resolve()),
  handleNewProject: vi.fn(),
  handleOpenProject: vi.fn(),
  setShowProjectBootstrap: setShowProjectBootstrapSpy,
  setBootstrapDismissed: setBootstrapDismissedSpy,
  setProjectPath: vi.fn(),
  setIsProjectDirty: vi.fn(),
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

const dismiss = async (): Promise<void> => {
  await act(async () => { await latest!.handleBootstrapDismiss(); });
};

beforeEach(() => {
  notifications.length = 0;
  loadSessionCacheMock.mockReset();
  loadSessionCacheMock.mockResolvedValue({ activeTab: 'dashboard', projectPath: null });
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  setShowProjectBootstrapSpy.mockClear();
  setBootstrapDismissedSpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleBootstrapDismiss', () => {
  it('cierra el bootstrap y guarda la decisión solo cuando la persistencia se confirma', async () => {
    render();

    await dismiss();

    expect(loadSessionCacheMock).toHaveBeenCalledTimes(1);
    expect(saveSessionCacheMock).toHaveBeenCalledWith({
      activeTab: 'dashboard',
      projectPath: null,
      bootstrapDismissed: true,
    });
    expect(setShowProjectBootstrapSpy).toHaveBeenCalledTimes(1);
    expect(setBootstrapDismissedSpy).toHaveBeenCalledWith(true);
    expect(notifications).toEqual([
      {
        message: 'Tus datos se guardan solo en este equipo. Usá "Nuevo"/"Abrir Proyecto" para fijar una ubicación segura.',
        type: 'error',
      },
    ]);
  });

  it('mantiene el bootstrap abierto y no marca la decisión si falla la escritura', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    await dismiss();

    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(setBootstrapDismissedSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      {
        message: 'No se pudo recordar tu elección: cuota excedida. El aviso volverá a aparecer al reabrir.',
        type: 'error',
      },
    ]);
  });

  it('notifica el motivo genérico y no cierra si falla la lectura del cache', async () => {
    loadSessionCacheMock.mockRejectedValueOnce('disco no disponible');
    render();

    await dismiss();

    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(setShowProjectBootstrapSpy).not.toHaveBeenCalled();
    expect(setBootstrapDismissedSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      {
        message: 'No se pudo recordar tu elección: error desconocido. El aviso volverá a aparecer al reabrir.',
        type: 'error',
      },
    ]);
  });
});
