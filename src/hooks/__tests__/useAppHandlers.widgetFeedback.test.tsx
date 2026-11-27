/**
 * useAppHandlers.widgetFeedback.test.tsx — contrato de persistencia del widget.
 *
 * Regresión: los dos handlers del widget llamaban `addWord` y, justo después,
 * `saveChanges()` en el mismo tick. `saveChanges` leía el `state` del render
 * anterior, así que la entrada nueva no se escribía en localStorage y el widget
 * anunciaba «añadida» igualmente. Sin léxico activo, `addWord` tampoco hacía
 * nada y el éxito seguía emitiéndose. Ahora ambos usan `addWordAndSave`, que
 * persiste la entrada calculada en el mismo tick y devuelve si lo logró.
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
const addWordSpy = vi.fn();
const addWordAndSaveSpy = vi.fn(() => true);
const saveChangesSpy = vi.fn();
let activeLexiconName: string | null = null;

const buildOptions = (): UseAppHandlersOptions => ({
  lexiconHook: {
    addWord: addWordSpy,
    addWordAndSave: addWordAndSaveSpy,
    saveChanges: saveChangesSpy,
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
  activeLexiconName,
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
  activeLexiconName = 'Nuevo';
  addWordSpy.mockClear();
  addWordAndSaveSpy.mockReset();
  addWordAndSaveSpy.mockReturnValue(true);
  saveChangesSpy.mockClear();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('persistencia de las entradas del widget', () => {
  it('handleWidgetAddWord sin léxico activo avisa y no toca el almacén', () => {
    activeLexiconName = null;
    render();

    act(() => { latest!.handleWidgetAddWord('talen'); });

    expect(addWordSpy).not.toHaveBeenCalled();
    expect(addWordAndSaveSpy).not.toHaveBeenCalled();
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No hay un léxico activo. Creá uno antes de agregar desde el widget.', type: 'error' },
    ]);
  });

  it('handleWidgetAddWord persiste en el mismo tick y sólo anuncia éxito si se guardó', () => {
    render();

    act(() => { latest!.handleWidgetAddWord('talen'); });

    expect(addWordAndSaveSpy).toHaveBeenCalledTimes(1);
    expect(addWordAndSaveSpy.mock.calls[0][0]).toMatchObject({
      Raíz: 'talen', Léxema: ['talen'], Categoría: 'sustantivo', Significado: ['[Pendiente]'],
    });
    expect(addWordSpy).not.toHaveBeenCalled();
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([{ message: 'Palabra "talen" añadida desde el Widget.', type: 'success' }]);
  });

  it('handleWidgetAddWord no anuncia éxito si falla la escritura', () => {
    addWordAndSaveSpy.mockReturnValue(false);
    render();

    act(() => { latest!.handleWidgetAddWord('talen'); });

    expect(addWordAndSaveSpy).toHaveBeenCalledTimes(1);
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toHaveLength(0);
  });

  it('handleWidgetAddInflection sin léxico activo avisa y no toca el almacén', () => {
    activeLexiconName = null;
    render();

    act(() => { latest!.handleWidgetAddInflection({ word: 'talen', originalMeaning: 'estrella', formName: 'plural' }); });

    expect(addWordSpy).not.toHaveBeenCalled();
    expect(addWordAndSaveSpy).not.toHaveBeenCalled();
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([
      { message: 'No hay un léxico activo. Creá una flexión desde un léxico activo.', type: 'error' },
    ]);
  });

  it('handleWidgetAddInflection persiste la flexión con significado derivado', () => {
    render();

    act(() => { latest!.handleWidgetAddInflection({ word: 'talen', originalMeaning: 'estrella', formName: 'plural' }); });

    expect(addWordAndSaveSpy).toHaveBeenCalledTimes(1);
    expect(addWordAndSaveSpy.mock.calls[0][0]).toMatchObject({
      Raíz: 'talen', Léxema: ['talen'], Categoría: 'desconocida', Significado: ['plural de estrella'],
    });
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toEqual([{ message: 'Flexión "talen" añadida.', type: 'success' }]);
  });

  it('handleWidgetAddInflection no anuncia éxito si falla la escritura', () => {
    addWordAndSaveSpy.mockReturnValue(false);
    render();

    act(() => { latest!.handleWidgetAddInflection({ word: 'talen', originalMeaning: 'estrella', formName: 'plural' }); });

    expect(addWordAndSaveSpy).toHaveBeenCalledTimes(1);
    expect(saveChangesSpy).not.toHaveBeenCalled();
    expect(notifications).toHaveLength(0);
  });
});
