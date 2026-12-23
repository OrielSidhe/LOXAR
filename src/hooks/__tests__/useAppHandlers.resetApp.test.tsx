/**
 * useAppHandlers.resetApp.test.tsx — contrato de persistencia al reiniciar la app.
 *
 * Regresión: `handleResetApp` limpiaba localStorage, escribía el cache con
 * `.catch(console.error)` y recargaba en el mismo tick. Si la escritura fallaba
 * o no terminaba antes del reload, la app volvía a arrancar con el cache viejo
 * (ruta de proyecto, tour y exportación) sin ningún aviso.
 *
 * Ahora la escritura se espera, un fallo se notifica como error y la recarga
 * solo ocurre después de que el cache quedó persistido.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.tourEnd.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM, VirtualConsole } from 'jsdom';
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

const navigations: string[] = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error: Error) => {
  if (/Not implemented: navigation/.test(error.message)) navigations.push(error.message);
});

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost',
  virtualConsole,
});
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: dom.window.localStorage,
});
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };
type Handlers = ReturnType<typeof useAppHandlers>;

const notifications: Notification[] = [];
const saveSessionCacheMock = vi.mocked(saveSessionCache);
const clearSpy = vi.spyOn(Object.getPrototypeOf(globalThis.localStorage) as Storage, 'clear');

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
  setShowProjectBootstrap: vi.fn(),
  setBootstrapDismissed: vi.fn(),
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
  activeTab: 'workbench',
  exportPath: '/tmp/export',
  isDirty: false,
  activeLexiconName: 'alemán',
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

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * `handleResetApp` ya no ejecuta la acción: pide el modal explícito
 * (confirmGlobalAction). El helper pide y confirma en un solo act para no
 * duplicar el contrato en cada test.
 */
const requestReset = (): void => {
  act(() => { latest!.handleResetApp(); });
};

const confirmReset = async (): Promise<void> => {
  await act(async () => {
    latest!.confirmGlobalAction();
    await Promise.resolve();
    await flush();
  });
};

const cancelReset = (): void => {
  act(() => { latest!.cancelGlobalAction(); });
};

beforeEach(() => {
  notifications.length = 0;
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  clearSpy.mockReset();
  navigations.length = 0;
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleResetApp', () => {
  it('pide el modal y no ejecuta nada hasta confirmar', async () => {
    render();

    requestReset();

    expect(clearSpy).not.toHaveBeenCalled();
    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(navigations).toHaveLength(0);
    expect(latest!.pendingGlobalConfirm?.title).toBe('Reiniciar la aplicación');
    expect(latest!.pendingGlobalConfirm?.confirmLabel).toBe('Reiniciar y borrar todo');
    expect(latest!.pendingGlobalConfirm?.description).toBeTruthy();
  });

  it('tras confirmar borra el storage, persiste el cache de reinicio y solo después recarga', async () => {
    render();

    requestReset();
    await confirmReset();

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(saveSessionCacheMock).toHaveBeenCalledWith({
      activeTab: 'dashboard',
      activeProfile: null,
      exportPath: null,
      projectPath: null,
      tourCompleted: false,
    });
    expect(navigations).toHaveLength(1);
    expect(notifications).toEqual([]);
  });

  it('no recarga y notifica el motivo si falla la escritura del cache', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    requestReset();
    await confirmReset();

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(navigations).toHaveLength(0);
    expect(notifications).toEqual([
      {
        message: 'No se pudo guardar el reinicio de la sesión: cuota excedida. La app no se recargó para no perder el cambio.',
        type: 'error',
      },
    ]);
  });

  it('espera a que la escritura termine antes de recargar', async () => {
      let settleWrite: (() => void) | null = null;
          const writeGate = new Promise<void>(resolve => { settleWrite = resolve; });
          saveSessionCacheMock.mockImplementationOnce(() => writeGate);
          render();

          let settled = false;
          const pending = (async () => { await writeGate; settled = true; })();
          await act(async () => { latest!.handleResetApp(); });
          await act(async () => { latest!.confirmGlobalAction(); await Promise.resolve(); await flush(); });

          expect(clearSpy).toHaveBeenCalledTimes(1);
          expect(saveSessionCacheMock).toHaveBeenCalledTimes(1);
          expect(navigations).toHaveLength(0);
          expect(settled).toBe(false);

          await act(async () => { settleWrite!(); });
          await act(async () => { await pending; });
          expect(settled).toBe(true);
          expect(navigations).toHaveLength(1);
    });

  it('cancelar no ejecuta la acción y cierra el pedido', async () => {
    render();

    requestReset();
    cancelReset();

    expect(clearSpy).not.toHaveBeenCalled();
    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(navigations).toHaveLength(0);
    expect(latest!.pendingGlobalConfirm).toBeNull();
  });

  it('notifica el motivo si no se pueden borrar los léxicos locales', async () => {
    clearSpy.mockImplementationOnce(() => { throw new Error('almacenamiento bloqueado'); });
    render();

    requestReset();
    await confirmReset();

    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(navigations).toHaveLength(0);
    expect(notifications).toEqual([
      {
        message: 'No se pudieron borrar los léxicos locales: almacenamiento bloqueado. La app no se reinició.',
        type: 'error',
      },
    ]);
  });
});
