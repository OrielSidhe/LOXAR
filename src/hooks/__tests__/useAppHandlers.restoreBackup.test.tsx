/**
 * useAppHandlers.restoreBackup.test.tsx — contrato de `handleRestoreBackup`:
 * el modal solo se cierra cuando el importador confirma que el backup fue
 * persistido; un archivo inválido o una escritura fallida deja el modal abierto.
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
type ImportResult = { completed: boolean; error?: string };

const notifications: Notification[] = [];
const openModalSpy = vi.fn();
const readBackupSpy = vi.fn<(path: string) => Promise<string>>();
const startImportSpy = vi.fn<(content: string) => Promise<ImportResult>>();

Object.defineProperty(dom.window, 'loxarBridge', {
  value: { readBackupFile: readBackupSpy },
  configurable: true,
  writable: true,
});

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    startImportProcess: startImportSpy,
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
  openModal: openModalSpy,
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
  exportPath: '/backups',
  isDirty: false,
  activeLexiconName: 'Primero',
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

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * `handleRestoreBackup` pide el modal explícito: la restauración sólo arranca
 * tras `confirmGlobalAction()`. Los helpers separan ambas fases para que cada
 * test pueda verificar que sin confirmar nada se lee ni se importa.
 */
const requestRestore = (fileName: string): void => {
  act(() => { latest!.handleRestoreBackup(fileName); });
};

const confirmRestore = async (): Promise<void> => {
  await act(async () => {
    latest!.confirmGlobalAction();
    await Promise.resolve();
    await flush();
  });
};

beforeEach(() => {
  notifications.length = 0;
  openModalSpy.mockReset();
  readBackupSpy.mockReset();
  startImportSpy.mockReset();
  readBackupSpy.mockResolvedValue('backup-json');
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

describe('handleRestoreBackup — cierre de modal solo con importación confirmada', () => {
  it('pide confirmación y no lee ni importa la copia sin confirmar', async () => {
    startImportSpy.mockResolvedValue({ completed: true });
    render();

    requestRestore('backup_1.json');

    expect(latest!.pendingGlobalConfirm?.title).toBe('Restaurar esta copia');
    expect(latest!.pendingGlobalConfirm?.confirmLabel).toBe('Restaurar copia');
    expect(readBackupSpy).not.toHaveBeenCalled();
    expect(startImportSpy).not.toHaveBeenCalled();
    expect(openModalSpy).not.toHaveBeenCalled();
  });

  it('cancelar no restaura la copia y cierra el pedido', async () => {
    render();

    requestRestore('backup_1.json');
    act(() => { latest!.cancelGlobalAction(); });

    expect(readBackupSpy).not.toHaveBeenCalled();
    expect(startImportSpy).not.toHaveBeenCalled();
    expect(openModalSpy).not.toHaveBeenCalled();
    expect(latest!.pendingGlobalConfirm).toBeNull();
  });

  it('cierra el modal cuando el importador confirma el backup persistido', async () => {
    startImportSpy.mockResolvedValue({ completed: true });
    render();

    requestRestore('backup_1.json');
    await confirmRestore();

    expect(readBackupSpy).toHaveBeenCalledWith('/backups/backup_1.json');
    expect(startImportSpy).toHaveBeenCalledWith('backup-json');
    expect(openModalSpy).toHaveBeenCalledWith('none');
    expect(notifications).toEqual([]);
  });

  it('mantiene el modal abierto y notifica el motivo cuando falla la persistencia', async () => {
    startImportSpy.mockResolvedValue({ completed: false, error: 'No se pudo guardar el léxico importado.' });
    render();

    requestRestore('backup_1.json');
    await confirmRestore();

    expect(openModalSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([{
      message: 'No se pudo guardar el léxico importado.',
      type: 'error',
    }]);
  });

  it('mantiene el modal abierto si el archivo no contiene un léxico', async () => {
    startImportSpy.mockResolvedValue({ completed: false });
    render();

    requestRestore('otro.json');
    await confirmRestore();

    expect(openModalSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([{
      message: 'No se pudo restaurar: el archivo no contiene un léxico válido.',
      type: 'error',
    }]);
  });
});
