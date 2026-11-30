/**
 * useAppHandlers.tourEnd.test.tsx — contrato de persistencia al cerrar el tour.
 *
 * Regresión: `onTourEnd` guardaba `tourCompleted: true` con
 * `.catch(console.error)`: un fallo de cuota o permisos se tragaba y el tour
 * volvía a aparecer en cada arranque sin que la app lo informara.
 *
 * Ahora la escritura se espera, un fallo se notifica como error y el tour se
 * cierra solo por la interacción del usuario, no por el resultado de I/O.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.bootstrapDismiss.test.tsx`).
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
const setIsTourActiveSpy = vi.fn();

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
  setIsTourActive: setIsTourActiveSpy,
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

const endTour = async (): Promise<void> => {
  await act(async () => { await latest!.onTourEnd(); });
};

beforeEach(() => {
  notifications.length = 0;
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  setIsTourActiveSpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('onTourEnd', () => {
  it('cierra el tour y persiste tourCompleted sin anunciar un error', async () => {
    render();

    await endTour();

    expect(setIsTourActiveSpy).toHaveBeenCalledWith(false);
    expect(saveSessionCacheMock).toHaveBeenCalledWith({ tourCompleted: true, activeTab: 'dashboard' });
    expect(notifications).toEqual([]);
  });

  it('notifica el motivo si falla la persistencia, sin anunciar éxito', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    await endTour();

    expect(setIsTourActiveSpy).toHaveBeenCalledWith(false);
    expect(notifications).toEqual([
      {
        message: 'No se pudo recordar que el recorrido ya se completó: cuota excedida',
        type: 'error',
      },
    ]);
  });

  it('espera a que la escritura termine antes de resolver', async () => {
    let settleWrite: (() => void) | null = null;
    saveSessionCacheMock.mockImplementationOnce(() => new Promise<void>(resolve => { settleWrite = resolve; }));
    render();

    let settled = false;
    const pending = latest!.onTourEnd().then(() => { settled = true; });
    await act(async () => { await Promise.resolve(); });

    expect(settled).toBe(false);
    expect(saveSessionCacheMock).toHaveBeenCalledTimes(1);

    await act(async () => { settleWrite!(); await pending; });
    expect(settled).toBe(true);
    expect(notifications).toEqual([]);
  });
});
