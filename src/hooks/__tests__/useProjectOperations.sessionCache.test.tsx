/**
 * useProjectOperations.sessionCache.test.tsx — contrato de persistencia de la
 * ruta del proyecto en el cache de sesión.
 *
 * Regresión: crear, abrir, guardar y guardar como anunciaban éxito y fijaban
 * `projectPath` aunque `saveSessionCache` rechazara (cuota, permisos, bridge).
 * Como el rejection se tragaba con `.catch(console.error)`, la ruta se perdía
 * al reabrir la app mientras la UI decía que todo había salido bien. Ahora la
 * escritura se espera y un fallo se notifica sin éxito falso ni cambio de ruta.
 *
 * Environment: jsdom manual (mismo patrón que `useProjectOperations.saveChanges.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { saveSessionCache } from '../../services/sessionCache';
import { createEmptyProject, projectToJson } from '../../services/projectFile';
import { useProjectOperations, type UseProjectOperationsOptions } from '../useProjectOperations';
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
const setProjectPathSpy = vi.fn();
const setCanvasStateSpy = vi.fn();
const setIsProjectDirtySpy = vi.fn();
const setProjectLastSavedSpy = vi.fn();
const writeMock = vi.mocked(writeTextFile);
const readMock = vi.mocked(readTextFile);
const openDialogMock = vi.mocked(openDialog);
const saveDialogMock = vi.mocked(saveDialog);
const saveSessionCacheMock = vi.mocked(saveSessionCache);

const buildOptions = (overrides: Partial<UseProjectOperationsOptions> = {}): UseProjectOperationsOptions => ({
  activeLexicon: [],
  activeLexiconName: 'Prueba',
  activeMetadata: null,
  activeGrammar: {} as GrammarManifest,
  activeProfile: { sampleText: '' } as unknown as GenerativeProfile,
  activeCustomFunctions: [],
  themeId: 'midnight' as ThemeId,
  exportPath: null,
  projectPath: 'C:/tmp/prueba.loxar',
  isProjectDirty: false,
  isDirty: false,
  canvasState: { nodes: [], edges: [] },
  sessionCacheData: null,
  activeTab: 'workbench' as AppTabId,
  showNotification: (message, type) => { notifications.push({ message, type }); },
  setIsLoading: () => {},
  setLoadingMessage: () => {},
  setProjectPath: setProjectPathSpy,
  setCanvasState: setCanvasStateSpy,
  setIsProjectDirty: setIsProjectDirtySpy,
  setProjectLastSaved: setProjectLastSavedSpy,
  setActiveTab: () => {},
  setExportPath: () => {},
  setBackups: () => {},
  lexicons: {},
  lexiconHook: {
    saveChanges: vi.fn(() => true),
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
  ...overrides,
});

let options = buildOptions();
let latest: Operations | null = null;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const Probe = () => {
  latest = useProjectOperations(options);
  return <div />;
};

const render = (overrides: Partial<UseProjectOperationsOptions> = {}): void => {
  options = buildOptions(overrides);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

const run = async (action: (ops: Operations) => Promise<void>): Promise<void> => {
  await act(async () => { await action(latest!); });
};

const successMessages = (): Notification[] => notifications.filter(n => n.type === 'success');

beforeEach(() => {
  notifications.length = 0;
  writeMock.mockReset();
  writeMock.mockResolvedValue(undefined);
  readMock.mockReset();
  readMock.mockResolvedValue(projectToJson(createEmptyProject('Proyecto abierto', 'Español')));
  openDialogMock.mockReset();
  openDialogMock.mockResolvedValue('C:/tmp/abierto.loxar');
  saveDialogMock.mockReset();
  saveDialogMock.mockResolvedValue('C:/tmp/destino.loxar');
  saveSessionCacheMock.mockReset();
  saveSessionCacheMock.mockResolvedValue(undefined);
  setProjectPathSpy.mockClear();
  setCanvasStateSpy.mockClear();
  setIsProjectDirtySpy.mockClear();
  setProjectLastSavedSpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('persistencia del cache de sesión en operaciones de proyecto', () => {
  it('handleSaveProject no anuncia éxito si falla el cache con ruta existente', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    await run(ops => ops.handleSaveProject());

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(successMessages()).toEqual([]);
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: cuota excedida', type: 'error' },
    ]);
  });

  it('handleSaveProject guarda y anuncia éxito cuando el cache responde', async () => {
    render();

    await run(ops => ops.handleSaveProject());

    expect(saveSessionCacheMock).toHaveBeenCalledWith({ projectPath: 'C:/tmp/prueba.loxar', activeTab: 'workbench' });
    expect(successMessages()).toEqual([{ message: 'Cambios guardados en el proyecto.', type: 'success' }]);
  });

  it('handleNewProject no fija la ruta ni anuncia éxito si falla el cache', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('sin permisos'));
    render();

    await run(ops => ops.handleNewProject());

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(successMessages()).toEqual([]);
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: sin permisos', type: 'error' },
    ]);
  });

  it('handleSaveProjectAs no fija la ruta ni anuncia éxito si falla el cache', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('disco lleno'));
    render();

    await run(ops => ops.handleSaveProjectAs());

    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(successMessages()).toEqual([]);
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: disco lleno', type: 'error' },
    ]);
  });

  it('handleOpenProject no fija la ruta ni anuncia éxito si falla el cache', async () => {
    saveSessionCacheMock.mockRejectedValueOnce(new Error('cuota excedida'));
    render();

    await run(ops => ops.handleOpenProject());

    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(successMessages()).toEqual([]);
    expect(notifications).toEqual([
      { message: 'La ruta del proyecto no se pudo guardar en la sesión: cuota excedida', type: 'error' },
    ]);
  });

  it('handleOpenProject anuncia éxito solo después de persistir la ruta', async () => {
    render();

    await run(ops => ops.handleOpenProject());

    expect(saveSessionCacheMock).toHaveBeenCalledWith({ projectPath: 'C:/tmp/abierto.loxar', activeTab: 'workbench' });
    expect(setProjectPathSpy).toHaveBeenCalledWith('C:/tmp/abierto.loxar');
    expect(successMessages()).toEqual([{ message: 'Proyecto "Proyecto abierto" abierto.', type: 'success' }]);
  });
});
