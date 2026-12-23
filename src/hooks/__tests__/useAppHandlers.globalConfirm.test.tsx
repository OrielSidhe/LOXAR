/**
 * useAppHandlers.globalConfirm.test.tsx — contrato de las confirmaciones de
 * acciones globales: salir (con/sin cambios sin guardar) y reiniciar.
 *
 * Regresión: `handleQuit` y `handleResetApp` usaban `window.confirm`, que en el
 * webview de Tauri no es un diálogo fiable (puede no bloquear o no devolver
 * resultado), así que la acción podía dispararse sin confirmación real. Ahora
 * el hook pide un modal y sólo ejecuta al confirmar.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import type { ReactNode } from 'react';
import { JSDOM } from 'jsdom';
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
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: dom.window.localStorage,
});
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };
type Handlers = ReturnType<typeof useAppHandlers>;

const notifications: Notification[] = [];
const quitApp = vi.fn();

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];
let latest: Handlers | null = null;

const buildOptions = (isDirty: boolean): UseAppHandlersOptions => ({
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
  activeTab: 'workbench',
  exportPath: null,
  isDirty,
  activeLexiconName: 'alemán',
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

const Probe = ({ isDirty }: { isDirty: boolean }) => {
  latest = useAppHandlers(buildOptions(isDirty));
  return <div />;
};

const render = (isDirty: boolean): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe isDirty={isDirty} />); });
};

/** Extrae el texto de un nodo React (el pedido describe el efecto en JSX). */
const textOf = (node: ReactNode): string => {
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => { root.render(<>{node}</>); });
  const text = host.textContent ?? '';
  act(() => root.unmount());
  return text;
};

beforeEach(() => {
  notifications.length = 0;
  quitApp.mockClear();
  Object.defineProperty(dom.window, 'loxarBridge', {
    value: { quitApp },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleQuit — confirmación explícita con cambios sin guardar', () => {
  it('sin cambios cierra directamente sin pedir confirmación', () => {
    render(false);

    act(() => { latest!.handleQuit(); });

    expect(quitApp).toHaveBeenCalledTimes(1);
    expect(latest!.pendingGlobalConfirm).toBeNull();
  });

  it('con cambios no cierra hasta confirmar y muestra el léxico afectado', () => {
    render(true);

    act(() => { latest!.handleQuit(); });

    expect(quitApp).not.toHaveBeenCalled();
    expect(latest!.pendingGlobalConfirm?.title).toBe('Salir con cambios sin guardar');
    expect(latest!.pendingGlobalConfirm?.confirmLabel).toBe('Salir igualmente');
    expect(textOf(latest!.pendingGlobalConfirm?.description)).toContain('alemán');
    expect(textOf(latest!.pendingGlobalConfirm?.description)).toContain('se perderán');

    act(() => { latest!.confirmGlobalAction(); });

    expect(quitApp).toHaveBeenCalledTimes(1);
    expect(latest!.pendingGlobalConfirm).toBeNull();
  });

  it('cancelar con cambios no cierra y cierra el pedido', () => {
    render(true);

    act(() => { latest!.handleQuit(); });
    act(() => { latest!.cancelGlobalAction(); });

    expect(quitApp).not.toHaveBeenCalled();
    expect(latest!.pendingGlobalConfirm).toBeNull();
  });
});

describe('handleResetApp — describe el alcance antes de borrar', () => {
  it('con cambios menciona lo perdido y todos los léxicos en el pedido', () => {
    render(true);

    act(() => { latest!.handleResetApp(); });

    expect(latest!.pendingGlobalConfirm?.title).toBe('Reiniciar la aplicación');
    expect(latest!.pendingGlobalConfirm?.confirmLabel).toBe('Reiniciar y borrar todo');
    expect(textOf(latest!.pendingGlobalConfirm?.description)).toContain('cambios sin guardar');
    expect(textOf(latest!.pendingGlobalConfirm?.description)).toContain('todos los léxicos');
    expect(notifications).toEqual([]);
  });

  it('sin cambios describe igualmente el borrado de todos los léxicos', () => {
    render(false);

    act(() => { latest!.handleResetApp(); });

    expect(textOf(latest!.pendingGlobalConfirm?.description)).toContain('todos los léxicos');
    expect(notifications).toEqual([]);
  });
});