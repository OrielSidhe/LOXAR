/**
 * useProjectOperations.saveChanges.test.tsx — contrato de `handleSaveChanges`.
 *
 * Regresión: el handler anunciaba "Cambios guardados." antes de escribir el
 * proyecto y silenciaba cualquier error de `writeTextFile` con `.catch(() => {})`.
 * Ahora la escritura se espera y un fallo se notifica como error sin éxito falso.
 *
 * Environment: jsdom manual (mismo patrón que `useAppTheme.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { writeTextFile, readTextFile } from '@tauri-apps/plugin-fs';
import { save as saveDialog, open as openDialog } from '@tauri-apps/plugin-dialog';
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
const setProjectLastSavedSpy = vi.fn();
const setProjectPathSpy = vi.fn();
const setCanvasStateSpy = vi.fn();
const saveChangesSpy = vi.fn();
const writeMock = vi.mocked(writeTextFile);
const readMock = vi.mocked(readTextFile);
const saveDialogMock = vi.mocked(saveDialog);
const openDialogMock = vi.mocked(openDialog);
const setIsProjectDirtySpy = vi.fn();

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
    saveChanges: saveChangesSpy,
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

const save = async (): Promise<void> => {
  await act(async () => { await latest!.handleSaveChanges(); });
};

beforeEach(() => {
  notifications.length = 0;
  writeMock.mockReset();
  saveDialogMock.mockReset();
  readMock.mockReset();
  openDialogMock.mockReset();
  setProjectLastSavedSpy.mockClear();
  setProjectPathSpy.mockClear();
  setCanvasStateSpy.mockClear();
  setIsProjectDirtySpy.mockClear();
  saveChangesSpy.mockClear();
  saveChangesSpy.mockReturnValue(true);
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleSaveChanges', () => {
  it('no anuncia éxito y notifica el error cuando falla la escritura del proyecto', async () => {
    writeMock.mockRejectedValueOnce(new Error('disco lleno'));
    render();

    await save();

    expect(saveChangesSpy).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([
      { message: 'No se pudo guardar el proyecto: disco lleno', type: 'error' },
    ]);
    expect(setProjectLastSavedSpy).not.toHaveBeenCalled();
  });

  it('anuncia éxito solo después de escribir el proyecto', async () => {
    writeMock.mockResolvedValueOnce(undefined);
    render();

    await save();

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(setProjectLastSavedSpy).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([{ message: 'Cambios guardados.', type: 'success' }]);
  });

  it('sin ruta de proyecto guarda el léxico sin invocar escritura de archivo', async () => {
    render({ projectPath: null });

    await save();

    expect(saveChangesSpy).toHaveBeenCalledTimes(1);
    expect(writeMock).not.toHaveBeenCalled();
    expect(notifications).toEqual([{ message: 'Cambios guardados.', type: 'success' }]);
  });

  it('no anuncia éxito si el léxico no se guardó aunque el proyecto se escriba', async () => {
    writeMock.mockResolvedValueOnce(undefined);
    saveChangesSpy.mockReturnValueOnce(false);
    render();

    await save();

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(setProjectLastSavedSpy).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([]);
  });

  it('sin ruta de proyecto no anuncia éxito si el léxico no se guardó', async () => {
    saveChangesSpy.mockReturnValueOnce(false);
    render({ projectPath: null });

    await save();

    expect(writeMock).not.toHaveBeenCalled();
    expect(notifications).toEqual([]);
  });
});

describe(' Guardar / Guardar como / Nuevo proyecto', () => {
  const run = async (name: 'handleSaveProject' | 'handleSaveProjectAs' | 'handleNewProject'): Promise<void> => {
    await act(async () => { await (latest![name] as () => Promise<void>)(); });
  };

  it('handleSaveProject con ruta: un fallo de escritura no anuncia éxito', async () => {
    writeMock.mockRejectedValueOnce(new Error('sin permisos'));
    render();

    await run('handleSaveProject');

    expect(notifications).toEqual([
      { message: 'No se pudo guardar el proyecto: sin permisos', type: 'error' },
    ]);
    expect(setProjectLastSavedSpy).not.toHaveBeenCalled();
    expect(setProjectPathSpy).not.toHaveBeenCalled();
  });

  it('handleSaveProject sin ruta: no fija la ruta elegida si falla la escritura', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/nuevo.loxar');
    writeMock.mockRejectedValueOnce(new Error('disco lleno'));
    render({ projectPath: null });

    await run('handleSaveProject');

    expect(saveDialogMock).toHaveBeenCalledTimes(1);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo guardar el proyecto: disco lleno', type: 'error' },
    ]);
  });

  it('handleSaveProject sin ruta: fija la ruta y anuncia éxito solo después de escribir', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/nuevo.loxar');
    writeMock.mockResolvedValueOnce(undefined);
    render({ projectPath: null });

    await run('handleSaveProject');

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(setProjectPathSpy).toHaveBeenCalledWith('C:/tmp/nuevo.loxar');
    expect(notifications).toEqual([{ message: 'Proyecto guardado.', type: 'success' }]);
  });

  it('handleSaveProjectAs: un fallo de escritura conserva la ruta anterior', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/otro.loxar');
    writeMock.mockRejectedValueOnce(new Error('ruta de solo lectura'));
    render();

    await run('handleSaveProjectAs');

    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo guardar el proyecto: ruta de solo lectura', type: 'error' },
    ]);
  });

  it('handleSaveProjectAs: anuncia éxito solo con la escritura confirmada', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/otro.loxar');
    writeMock.mockResolvedValueOnce(undefined);
    render();

    await run('handleSaveProjectAs');

    expect(setProjectPathSpy).toHaveBeenCalledWith('C:/tmp/otro.loxar');
    expect(notifications).toEqual([{ message: 'Proyecto guardado como.', type: 'success' }]);
  });

  it('handleNewProject: un fallo de escritura no cambia la ruta ni anuncia creación', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/creado.loxar');
    writeMock.mockRejectedValueOnce(new Error('disco lleno'));
    render();

    await run('handleNewProject');

    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo guardar el proyecto: disco lleno', type: 'error' },
    ]);
  });

  it('handleNewProject: un fallo del diálogo notifica error y nunca escribe', async () => {
    saveDialogMock.mockRejectedValueOnce(new Error('diálogo caído'));
    render();

    await run('handleNewProject');

    expect(writeMock).not.toHaveBeenCalled();
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No se pudo seleccionar la ubicación del proyecto: diálogo caído', type: 'error' },
    ]);
  });

  it('handleNewProject: confirma la creación solo después de escribir el proyecto vacío', async () => {
    saveDialogMock.mockResolvedValueOnce('C:/tmp/creado.loxar');
    writeMock.mockResolvedValueOnce(undefined);
    render();

    await run('handleNewProject');

    expect(writeMock).toHaveBeenCalledTimes(1);
    expect(setProjectPathSpy).toHaveBeenCalledWith('C:/tmp/creado.loxar');
    expect(notifications).toEqual([
      { message: 'Proyecto "Nuevo Proyecto" creado.', type: 'success' },
    ]);
  });
});

describe('handleOpenProject', () => {
  const validProject = JSON.stringify({
    version: '0.1.0',
    conlangName: 'Prueba',
    mainLanguage: 'Español',
    updatedAt: '2026-11-27T00:00:00.000Z',
    lexicons: {},
  });
  const open = async (): Promise<void> => {
    await act(async () => { await latest!.handleOpenProject(); });
  };

  it('rechaza un JSON que no es un proyecto LOXAR sin fijar ruta ni anunciar éxito', async () => {
    openDialogMock.mockResolvedValueOnce('C:/tmp/no-proyecto.loxar');
    readMock.mockResolvedValueOnce('{}');
    render();

    await open();

    expect(notifications).toEqual([
      { message: 'El archivo no es un proyecto LOXAR válido.', type: 'error' },
    ]);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setProjectLastSavedSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(setCanvasStateSpy).not.toHaveBeenCalled();
  });

  it('no anuncia éxito ni toca el canvas si falla la única lectura del archivo', async () => {
    openDialogMock.mockResolvedValueOnce('C:/tmp/roto.loxar');
    readMock.mockRejectedValueOnce(new Error('archivo ilegible'));
    render();

    await open();

    expect(readMock).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([{ message: 'archivo ilegible', type: 'error' }]);
    expect(setProjectPathSpy).not.toHaveBeenCalled();
    expect(setIsProjectDirtySpy).not.toHaveBeenCalled();
    expect(setCanvasStateSpy).not.toHaveBeenCalled();
  });

  it('fija la ruta y anuncia éxito solo después de restaurar el proyecto', async () => {
    openDialogMock.mockResolvedValueOnce('C:/tmp/abierto.loxar');
    readMock.mockResolvedValue(validProject);
    render();

    await open();

    expect(readMock).toHaveBeenCalledTimes(1);
    expect(setProjectPathSpy).toHaveBeenCalledWith('C:/tmp/abierto.loxar');
    expect(setIsProjectDirtySpy).toHaveBeenCalledWith(false);
    expect(setCanvasStateSpy).toHaveBeenCalledWith({ nodes: [], edges: [] });
    expect(notifications).toEqual([{ message: 'Proyecto "Prueba" abierto.', type: 'success' }]);
  });

  it('restaura el canvas del proyecto abierto en lugar del canvas previo', async () => {
    const canvas = { nodes: [{ id: 'n1' }], edges: [{ id: 'e1' }] };
    openDialogMock.mockResolvedValueOnce('C:/tmp/con-canvas.loxar');
    readMock.mockResolvedValueOnce(JSON.stringify({ ...JSON.parse(validProject), canvas }));
    render({ canvasState: { nodes: [{ id: 'viejo' }], edges: [] } });

    await open();

    expect(readMock).toHaveBeenCalledTimes(1);
    expect(setCanvasStateSpy).toHaveBeenCalledTimes(1);
    expect(setCanvasStateSpy).toHaveBeenCalledWith(canvas);
    expect(notifications).toEqual([{ message: 'Proyecto "Prueba" abierto.', type: 'success' }]);
  });
});
