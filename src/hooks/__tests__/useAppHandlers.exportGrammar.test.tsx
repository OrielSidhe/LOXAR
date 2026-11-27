/**
 * useAppHandlers.exportGrammar.test.tsx — contrato de exportación de gramática.
 *
 * Regresión: `handleExportGrammar` no comprobaba `exportPath`, a diferencia de
 * `handleFileExport`. Con el bootstrap descartado («Más tarde») el botón
 * «Exportar gramática» construía `undefined/gramatica_<fecha>.json` y el
 * usuario recibía un error de E/S incomprensible (o escribía en una carpeta
 * `undefined` del directorio de trabajo si ésta existía). Ahora se exige la
 * carpeta de exportación antes de invocar al bridge.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.aiFeedback.test.tsx`).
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
const exportFileMock = vi.fn(() => Promise.resolve({ success: true }));
let currentExportPath: string | null = null;

(globalThis.window as unknown as {
  loxarBridge: { exportFile: (options: { filePath: string; content: string }) => Promise<{ success: boolean; error?: string }> };
}).loxarBridge = { exportFile: exportFileMock };

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {} as unknown as UseAppHandlersOptions['lexiconHook'],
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
  exportPath: currentExportPath,
  isDirty: false,
  activeLexiconName: null,
  sessionCacheData: null,
  generationModes: [],
  activeLexicon: [],
  activeGrammar: { rules: [] } as unknown as UseAppHandlersOptions['activeGrammar'],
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

const render = (exportPath: string | null): void => {
  currentExportPath = exportPath;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

beforeEach(() => {
  notifications.length = 0;
  exportFileMock.mockReset();
  exportFileMock.mockResolvedValue({ success: true });
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
  currentExportPath = null;
});

describe('handleExportGrammar', () => {
  it('sin carpeta de exportación avisa y nunca llama al bridge', async () => {
    render(null);

    await act(async () => { await latest!.handleExportGrammar(); });

    expect(exportFileMock).not.toHaveBeenCalled();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain('carpeta de exportación');
  });

  it('con carpeta válida escribe el JSON de la gramática y anuncia éxito', async () => {
    render('C:/exports');

    await act(async () => { await latest!.handleExportGrammar(); });

    expect(exportFileMock).toHaveBeenCalledTimes(1);
    const { filePath, content } = exportFileMock.mock.calls[0][0];
    expect(filePath.startsWith('C:/exports/')).toBe(true);
    expect(filePath.endsWith('.loxar-grammar.json')).toBe(true);
    expect(JSON.parse(content)).toEqual({ rules: [] });
    expect(notifications).toEqual([
      { message: expect.stringContaining('Gramática exportada a') as unknown as string, type: 'success' },
    ]);
  });

  it('notifica el motivo cuando el bridge devuelve success=false', async () => {
    exportFileMock.mockResolvedValueOnce({ success: false, error: 'permiso denegado' });
    render('C:/exports');

    await act(async () => { await latest!.handleExportGrammar(); });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain('permiso denegado');
  });

  it('notifica el motivo cuando el bridge rechaza la promesa', async () => {
    exportFileMock.mockRejectedValueOnce(new Error('disco desmontado'));
    render('C:/exports');

    await act(async () => { await latest!.handleExportGrammar(); });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain('disco desmontado');
  });
});
