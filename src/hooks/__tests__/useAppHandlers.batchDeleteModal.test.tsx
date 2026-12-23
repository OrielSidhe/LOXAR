/**
 * useAppHandlers.batchDeleteModal.test.tsx — contrato del borrado por lote:
 * el botón «Eliminar entradas seleccionadas» sólo solicita una confirmación
 * explícita (modal con los nombres de las entradas), no muta al pedirla y
 * borra sólo al confirmar. Sustituye al `window.confirm` de uso.batchDelete,
 * que en el webview de Tauri no es un diálogo fiable.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useAppHandlers, type UseAppHandlersOptions } from '../useAppHandlers';
import type { LexiconEntry } from '../../types';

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
const deleteBatchWords = vi.fn<[Set<string>], void>();

const entry = (id: string, lexema: string): LexiconEntry => ({
  ID: id,
  Raíz: lexema,
  Léxema: [lexema],
  Categoría: 'sustantivo',
  Significado: ['significado'],
  extraData: {},
});

const buildOptions = (ids: string[]): UseAppHandlersOptions => ({
  lexiconHook: {
    lexiconNames: ['Principal'],
    activeLexicon: [entry('e1', 'kala'), entry('e2', 'mira')],
    deleteBatchWords,
    batchUpdateFunction: vi.fn(),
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
  activeLexiconName: 'Principal',
  sessionCacheData: null,
  generationModes: [],
  activeLexicon: [entry('e1', 'kala'), entry('e2', 'mira')],
  activeGrammar: {} as UseAppHandlersOptions['activeGrammar'],
  activeMetadata: null,
  activeCustomFunctions: [],
  incompleteEntries: [],
  selectedIds: new Set(ids),
  showNotification: (message, type) => { notifications.push({ message, type }); },
});

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];
let latest: Handlers | null = null;
const Probe = () => {
  latest = useAppHandlers(buildOptions(['e1', 'e2']));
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
  deleteBatchWords.mockReset();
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

describe('handleBatchDelete — confirmación explícita', () => {
  it('sólo pide la confirmación y no borra', () => {
    render();

    act(() => { latest!.handleBatchDelete(); });

    expect(deleteBatchWords).not.toHaveBeenCalled();
    expect(latest!.pendingBatchDelete).toEqual({
      ids: ['e1', 'e2'],
      labels: ['kala', 'mira'],
    });
    expect(notifications).toEqual([]);
  });

  it('confirma y borra exactamente las entradas seleccionadas', () => {
    render();

    act(() => { latest!.handleBatchDelete(); });
    act(() => { latest!.confirmBatchDelete(); });

    expect(deleteBatchWords).toHaveBeenCalledTimes(1);
    expect(deleteBatchWords).toHaveBeenCalledWith(new Set(['e1', 'e2']));
    expect(latest!.pendingBatchDelete).toBeNull();
    expect(notifications).toEqual([{ message: '2 entradas eliminadas.', type: 'success' }]);
  });

  it('cancelar no borra ni notifica', () => {
    render();

    act(() => { latest!.handleBatchDelete(); });
    act(() => { latest!.cancelBatchDelete(); });

    expect(deleteBatchWords).not.toHaveBeenCalled();
    expect(latest!.pendingBatchDelete).toBeNull();
    expect(notifications).toEqual([]);
  });

  it('sin selección no abre el modal ni borra', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounts.push({ root, container });
    const EmptyProbe = ({ ids }: { ids: string[] }) => {
      latest = useAppHandlers(buildOptions(ids));
      return <div />;
    };
    act(() => { root.render(<EmptyProbe ids={[]} />); });

    act(() => { latest!.handleBatchDelete(); });

    expect(deleteBatchWords).not.toHaveBeenCalled();
    expect(latest!.pendingBatchDelete).toBeNull();
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  });
});