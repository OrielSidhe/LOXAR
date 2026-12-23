/**
 * useProjectOperations.exportPath.test.tsx — contrato de `handleSetExportPath`.
 *
 * Regresión: `window.loxarBridge.getDirectoryPath()` (que envuelve el diálogo
 * nativo de Tauri) podía rechazarse por permisos o error del diálogo. El handler
 * no lo capturaba: producía un rejection no controlado y ningún aviso visible.
 * Ahora un fallo se notifica como error, no fija la ruta ni persiste el cache;
 * una cancelación (`null`) sigue siendo silenciosa por diseño. Tampoco se anuncia
 * éxito si la escritura del cache falla: antes `.catch(console.error)` tragaba el
 * rejection, fijaba la ruta y la carpeta se perdía al reabrir la app.
 *
 * Environment: jsdom manual (mismo patrón que `useProjectOperations.saveChanges.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useProjectOperations, type UseProjectOperationsOptions } from '../useProjectOperations';
import { saveSessionCache } from '../../services/sessionCache';
import type {
  GenerativeProfile,
  GrammarManifest,
  InflectionProfile,
  NeographyProfile,
} from '../../types';
import type { ThemeId } from '../../services/themeService';
import type { AppTabId } from '../../utils/appTabs';

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(),
  readTextFile: vi.fn(),
  exists: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock('../../services/sessionCache', () => ({
  saveSessionCache: vi.fn(() => Promise.resolve()),
  loadSessionCache: vi.fn(() => null),
}));
vi.mock('../../services/sqlStorage', () => ({
  loadLexicon: vi.fn(),
  listLexiconNames: vi.fn(),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };
type Operations = ReturnType<typeof useProjectOperations>;

const notifications: Notification[] = [];
const setExportPathSpy = vi.fn();
const getDirectoryPathMock = vi.fn(() => Promise.resolve(null as string | null));
const saveSessionCacheMock = vi.mocked(saveSessionCache);

(globalThis.window as unknown as {
  loxarBridge: { getDirectoryPath: () => Promise<string | null> };
}).loxarBridge = { getDirectoryPath: getDirectoryPathMock };

const buildOptions = (): UseProjectOperationsOptions => ({
  activeLexicon: [],
  activeLexiconName: 'Prueba',
  activeMetadata: null,
  activeGrammar: {} as GrammarManifest,
  activeProfile: { sampleText: '' } as unknown as GenerativeProfile,
  activeCustomFunctions: [],
  themeId: 'midnight' as ThemeId,
  exportPath: null,
  projectPath: null,
  isProjectDirty: false,
  isDirty: false,
  canvasState: { nodes: [], edges: [] },
  sessionCacheData: null,
  activeTab: 'workbench' as AppTabId,
  showNotification: (message, type) => { notifications.push({ message, type }); },
  setIsLoading: () => {},
  setLoadingMessage: () => {},
  setProjectPath: () => {},
  setCanvasState: () => {},
  setIsProjectDirty: () => {},
  setProjectLastSaved: () => {},
  setActiveTab: () => {},
  setExportPath: setExportPathSpy,
  setBackups: () => {},
  lexicons: {},
  lexiconHook: {
    saveChanges: vi.fn(),
    upsertLexiconData: vi.fn(),
    updateGrammarManifest: vi.fn(),
    updateGenerativeProfile: vi.fn(),
    updateNeographyProfile: vi.fn(),
    updateInflectionProfile: vi.fn(),
    updateCorpus: vi.fn(),
    addCustomFunction: vi.fn(),
    startImportProcess: vi.fn(),
    activeNeographyProfile: {} as NeographyProfile,
    activeInflectionProfile: {} as InflectionProfile,
    activeCorpus: [],
  },
});

let latest: Operations | null = null;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const Probe = () => {
  latest = useProjectOperations(buildOptions());
  return <div />;
};

const render = (): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

const setExportPath = async (): Promise<void> => {
  await act(async () => { await latest!.handleSetExportPath(); });
};

beforeEach(() => {
  notifications.length = 0;
  getDirectoryPathMock.mockReset();
  getDirectoryPathMock.mockResolvedValue(null);
  setExportPathSpy.mockClear();
  saveSessionCacheMock.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleSetExportPath', () => {
  it('notifica el error y no fija ni persiste la ruta cuando falla el diálogo', async () => {
    getDirectoryPathMock.mockRejectedValueOnce(new Error('diálogo denegado'));
    render();

    await setExportPath();

    expect(getDirectoryPathMock).toHaveBeenCalledTimes(1);
    expect(setExportPathSpy).not.toHaveBeenCalled();
    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo seleccionar la carpeta de exportación: diálogo denegado', type: 'error' },
    ]);
  });

  it('cancelar el diálogo es silencioso y no altera la ruta', async () => {
    getDirectoryPathMock.mockResolvedValueOnce(null);
    render();

    await setExportPath();

    expect(setExportPathSpy).not.toHaveBeenCalled();
    expect(saveSessionCacheMock).not.toHaveBeenCalled();
    expect(notifications).toEqual([]);
  });

  it('no anuncia éxito ni fija la ruta si falla la escritura del cache', async () => {
    getDirectoryPathMock.mockResolvedValueOnce('C:/loxar/export');
    saveSessionCacheMock.mockRejectedValueOnce(new Error('disco lleno'));
    render();

    await setExportPath();

    expect(saveSessionCacheMock).toHaveBeenCalledWith({ exportPath: 'C:/loxar/export', activeTab: 'workbench' });
    expect(setExportPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo guardar la carpeta de exportación en "C:/loxar/export": disco lleno', type: 'error' },
    ]);
  });

  it('fija y persiste la carpeta elegida solo tras una selección válida', async () => {
    getDirectoryPathMock.mockResolvedValueOnce('C:/loxar/export');
    render();

    await setExportPath();

    expect(setExportPathSpy).toHaveBeenCalledWith('C:/loxar/export');
    expect(saveSessionCacheMock).toHaveBeenCalledWith({ exportPath: 'C:/loxar/export', activeTab: 'workbench' });
    expect(notifications).toEqual([{ message: 'Carpeta de exportación establecida.', type: 'success' }]);
  });
});
