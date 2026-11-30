/**
 * useAppHandlers.aiFeedback.test.tsx — contrato de feedback ante fallo de IA.
 *
 * Regresión: `handleAiCompleteFunctions` y `handleAiFillMissing` ponían el
 * estado en `error` pero no emitían notificación, de modo que los botones
 * visibles «Completar funciones» y «Generación masiva» terminaban en silencio
 * cuando el proveedor fallaba. Ahora cada ruta notifica el error concreto.
 *
 * Environment: jsdom manual (mismo patrón que `useAppHandlers.bootstrapImportLocal.test.tsx`).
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
const aiCompleteFunctionsSpy = vi.fn();
const aiFillMissingFieldsSpy = vi.fn();
const setAiStatusSpy = vi.fn();
const setAiProgressSpy = vi.fn();

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    lexiconNames: [],
    aiCompleteFunctions: aiCompleteFunctionsSpy,
    aiFillMissingFields: aiFillMissingFieldsSpy,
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
  setAiStatus: setAiStatusSpy,
  setAiProgress: setAiProgressSpy,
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
  aiCompleteFunctionsSpy.mockReset();
  aiFillMissingFieldsSpy.mockReset();
  setAiStatusSpy.mockClear();
  setAiProgressSpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('feedback ante fallo de IA en operaciones masivas', () => {
  it('handleAiCompleteFunctions notifica el fallo del proveedor sin anunciar éxito', async () => {
    aiCompleteFunctionsSpy.mockRejectedValueOnce(new Error('sin clave de API'));
    render();

    await act(async () => { await latest!.handleAiCompleteFunctions('Básico', 'Completado de funciones finalizado'); });

    expect(setAiStatusSpy).toHaveBeenCalledWith('error');
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain('sin clave de API');
    expect(notifications.some(n => n.message === 'Completado de funciones finalizado')).toBe(false);
  });

  it('handleAiFillMissing notifica el fallo del proveedor sin anunciar éxito', async () => {
    aiFillMissingFieldsSpy.mockRejectedValueOnce(new Error('cuota agotada'));
    render();

    await act(async () => { await latest!.handleAiFillMissing('Básico', 'Generación masiva completada'); });

    expect(setAiStatusSpy).toHaveBeenCalledWith('error');
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain('cuota agotada');
    expect(notifications.some(n => n.message === 'Generación masiva completada')).toBe(false);
  });

  it('conserva los mensajes de éxito cuando el proveedor responde', async () => {
    aiCompleteFunctionsSpy.mockResolvedValueOnce({ count: 2 });
    aiFillMissingFieldsSpy.mockResolvedValueOnce({ count: 1, errorNotified: false });
    render();

    await act(async () => { await latest!.handleAiCompleteFunctions('Básico', 'Funciones completadas'); });
    await act(async () => { await latest!.handleAiFillMissing('Básico', 'Campos completados'); });

    expect(notifications).toEqual([
      { message: 'Funciones completadas', type: 'success' },
      { message: 'Campos completados', type: 'success' },
    ]);
  });

  it('handleAiCompleteFunctions no anuncia éxito cuando el hook no procesó entradas', async () => {
    // Sin léxico activo, sin entradas o sin entradas pendientes, el hook
    // devuelve { count: 0 }. El botón debe decir que no había nada que hacer,
    // no «Funciones completadas».
    aiCompleteFunctionsSpy.mockResolvedValueOnce({ count: 0 });
    render();

    await act(async () => { await latest!.handleAiCompleteFunctions('Básico', 'Funciones completadas'); });

    expect(setAiStatusSpy).toHaveBeenCalledWith('error');
    expect(notifications).toEqual([
      { message: 'No hay entradas pendientes de completar funciones con IA.', type: 'error' },
    ]);
    expect(notifications.some(n => n.message === 'Funciones completadas')).toBe(false);
  });

  it('handleAiFillMissing no anuncia éxito cuando el hook no completó campos', async () => {
    // Perfil incompleto, sin pendientes o proveedor caído: el hook devuelve
    // { count: 0 }. El botón debe decir que no había nada que hacer, no
    // «Campos completados».
    aiFillMissingFieldsSpy.mockResolvedValueOnce({ count: 0, errorNotified: false });
    render();

    await act(async () => { await latest!.handleAiFillMissing('Básico', 'Campos completados'); });

    expect(setAiStatusSpy).toHaveBeenCalledWith('error');
    expect(setAiProgressSpy).toHaveBeenCalledWith(null);
    expect(notifications).toEqual([
      { message: 'No hay campos pendientes de completar con IA.', type: 'error' },
    ]);
    expect(notifications.some(n => n.message === 'Campos completados')).toBe(false);
  });

  it('handleAiFillMissing no duplica el aviso cuando el hook ya notificó el fallo', async () => {
    // El hook avisa del perfil incompleto o del fallo del proveedor; el
    // handler sólo debe marcar el estado, no emitir un segundo toast.
    aiFillMissingFieldsSpy.mockResolvedValueOnce({ count: 0, errorNotified: true });
    render();

    await act(async () => { await latest!.handleAiFillMissing('Básico', 'Campos completados'); });

    expect(setAiStatusSpy).toHaveBeenCalledWith('error');
    expect(notifications).toEqual([]);
  });
});
