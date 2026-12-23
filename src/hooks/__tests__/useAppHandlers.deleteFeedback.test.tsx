/**
 * useAppHandlers.deleteFeedback.test.tsx — contrato de feedback al eliminar un
 * léxico: `deleteLexicon` puede fallar en silencio (localStorage lleno o no-op),
 * así que el handler sólo anuncia éxito cuando el hook confirma la eliminación.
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
const deleteLexiconSpy = vi.fn<[string], boolean>();

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    lexiconNames: [],
    deleteLexicon: deleteLexiconSpy,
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
  deleteLexiconSpy.mockReset();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleDeleteLexicon — confirmación modal', () => {
  it('solo solicita la confirmación y no borra', () => {
    deleteLexiconSpy.mockReturnValue(true);
    render();

    act(() => { latest!.handleDeleteLexicon('Primero'); });

    expect(latest!.pendingDeleteLexicon).toBe('Primero');
    expect(deleteLexiconSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([]);
  });

  it('confirma y borra con el nombre del conlang', () => {
    deleteLexiconSpy.mockReturnValue(true);
    render();

    act(() => { latest!.handleDeleteLexicon('Primero'); });
    act(() => { latest!.confirmDeleteLexicon(); });

    expect(deleteLexiconSpy).toHaveBeenCalledWith('Primero');
    expect(latest!.pendingDeleteLexicon).toBeNull();
    expect(notifications).toEqual([{ message: 'Léxico "Primero" eliminado.', type: 'success' }]);
  });

  it('cancelar no borra ni notifica', () => {
    deleteLexiconSpy.mockReturnValue(true);
    render();

    act(() => { latest!.handleDeleteLexicon('Primero'); });
    act(() => { latest!.cancelDeleteLexicon(); });

    expect(deleteLexiconSpy).not.toHaveBeenCalled();
    expect(latest!.pendingDeleteLexicon).toBeNull();
    expect(notifications).toEqual([]);
  });

  it('si el hook devuelve false, notifica error y no anuncia eliminación', () => {
    deleteLexiconSpy.mockReturnValue(false);
    render();

    act(() => { latest!.handleDeleteLexicon('Primero'); });
    act(() => { latest!.confirmDeleteLexicon(); });

    expect(notifications).toEqual([{
      message: 'No se pudo eliminar "Primero". Revisá el nombre elegido.',
      type: 'error',
    }]);
  });

  it('si el hook lanza, muestra el motivo', () => {
    deleteLexiconSpy.mockImplementation(() => { throw new Error('Almacenamiento no disponible'); });
    render();

    act(() => { latest!.handleDeleteLexicon('Primero'); });
    act(() => { latest!.confirmDeleteLexicon(); });

    expect(notifications).toEqual([{ message: 'Almacenamiento no disponible', type: 'error' }]);
  });
});
