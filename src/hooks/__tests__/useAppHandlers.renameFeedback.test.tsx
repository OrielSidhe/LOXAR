/**
 * useAppHandlers.renameFeedback.test.tsx — contrato de feedback del renombrado.
 * `renameLexicon` devuelve false en un no-op; el handler no debe anunciar éxito.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useAppHandlers, type UseAppHandlersOptions } from '../useAppHandlers';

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
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type?: 'success' | 'error' };
type Handlers = ReturnType<typeof useAppHandlers>;

const notifications: Notification[] = [];
const renameLexiconSpy = vi.fn<[string, string], boolean>();

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    lexiconNames: [],
    renameLexicon: renameLexiconSpy,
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
  activeTab: 'dashboard',
  exportPath: null,
  isDirty: false,
  activeLexiconName: null,
  sessionCacheData: null,
  generationModes: [],
  activeLexicon: [],
  activeGrammar: {} as UseAppHandlersOptions['activeGrammar'],
  activeMetadata: null,
  activeCustomFunctions: [],
  incompleteEntries: [],
  selectedIds: new Set<string>(),
  showNotification: (message, type) => { notifications.push({ message, type }); },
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

beforeEach(() => {
  notifications.length = 0;
  renameLexiconSpy.mockReset();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleRenameLexicon — sin éxito falso', () => {
  it('si el hook devuelve false, notifica error y no anuncia renombrado', () => {
    renameLexiconSpy.mockReturnValue(false);
    render();

    act(() => { latest!.handleRenameLexicon('Primero', 'Nuevo'); });

    expect(notifications).toEqual([{
      message: 'No se pudo renombrar "Primero". Revisá el nombre elegido.',
      type: 'error',
    }]);
  });

  it('si el hook renombra, mantiene el mensaje de éxito', () => {
    renameLexiconSpy.mockReturnValue(true);
    render();

    act(() => { latest!.handleRenameLexicon('Primero', 'Nuevo'); });

    expect(notifications).toEqual([{ message: 'Léxico renombrado a "Nuevo".', type: 'success' }]);
  });

  it('si el hook lanza, muestra el motivo', () => {
    renameLexiconSpy.mockImplementation(() => { throw new Error('Ya existe un léxico con el nombre "Nuevo".'); });
    render();

    act(() => { latest!.handleRenameLexicon('Primero', 'Nuevo'); });

    expect(notifications).toEqual([{
      message: 'Ya existe un léxico con el nombre "Nuevo".',
      type: 'error',
    }]);
  });
});
