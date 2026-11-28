/**
 * useWidgetBridge.test.tsx — contrato de frontera IPC del widget flotante.
 *
 * Regresión: los listeners asumían que el payload tenía la forma del contrato;
 * un evento con `null`, campos vacíos o un handler que lanzaba dejaba al widget
 * esperando una respuesta que nunca llegaba o insertaba entradas vacías.
 * Ahora los payloads se validan y las dos peticiones con respuesta siempre
 * emiten un resultado (null / []), incluso cuando el handler falla.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import type { UnlistenFn } from '@tauri-apps/api/event';
import { useWidgetBridge, type UseWidgetBridgeOptions } from '../useWidgetBridge';
import type { LexiconEntry } from '../../types';

const harness = vi.hoisted(() => ({
  listeners: new Map<string, (event: { payload: unknown }) => unknown>(),
  emitMock: vi.fn((_event: string, _payload: unknown) => Promise.resolve()),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: (name: string, cb: (event: { payload: unknown }) => unknown): Promise<UnlistenFn> => {
    harness.listeners.set(name, cb);
    return Promise.resolve(() => { harness.listeners.delete(name); });
  },
  emit: (event: string, payload: unknown): Promise<void> => harness.emitMock(event, payload),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
Object.defineProperty(dom.window, '__TAURI_INTERNALS__', { value: {}, configurable: true });
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const onAddWord = vi.fn();
const onAddInflection = vi.fn();
const onSearch = vi.fn(() => null as LexiconEntry | null);
const onInflectRequest = vi.fn(() => [] as unknown[]);
const openWidget = vi.fn();

const buildOptions = (): UseWidgetBridgeOptions => ({
  onAddWord,
  onAddInflection,
  onSearch,
  onInflectRequest,
  openWidget,
});

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];
const Probe = () => {
  useWidgetBridge(buildOptions());
  return <div />;
};

const render = async (): Promise<void> => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  await act(async () => {
    root.render(<Probe />);
    await Promise.resolve();
    await Promise.resolve();
  });
};

const fire = async (event: string, payload: unknown): Promise<void> => {
  const listener = harness.listeners.get(event);
  if (!listener) throw new Error(`listener no registrado: ${event}`);
  await act(async () => { await listener({ payload }); });
};

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  harness.listeners.clear();
  harness.emitMock.mockClear();
  onAddWord.mockClear();
  onAddInflection.mockClear();
  onSearch.mockReset();
  onSearch.mockReturnValue(null);
  onInflectRequest.mockReset();
  onInflectRequest.mockReturnValue([]);
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  errorSpy.mockRestore();
});

describe('validación de payloads del widget', () => {
  it('descarta palabras vacías y valores no string sin tocar el léxico', async () => {
    await render();

    await fire('widget:request-add-word', '   ');
    await fire('widget:request-add-word', 42);
    await fire('widget:request-add-word', null);

    expect(onAddWord).not.toHaveBeenCalled();
    expect(harness.emitMock).not.toHaveBeenCalled();
  });

  it('acepta la palabra válida recortada', async () => {
    await render();

    await fire('widget:request-add-word', '  talen  ');

    expect(onAddWord).toHaveBeenCalledTimes(1);
    expect(onAddWord).toHaveBeenCalledWith('talen');
  });

  it('descarta flexiones incompletas', async () => {
    await render();

    await fire('widget:request-add-inflection', null);
    await fire('widget:request-add-inflection', { word: 'talen', formName: 'plural' });
    await fire('widget:request-add-inflection', { word: '  ', originalMeaning: 'estrella', formName: 'plural' });

    expect(onAddInflection).not.toHaveBeenCalled();
  });

  it('acepta la flexión completa y normalizada', async () => {
    await render();

    await fire('widget:request-add-inflection', { word: ' talen ', originalMeaning: ' estrella ', formName: ' plural ' });

    expect(onAddInflection).toHaveBeenCalledWith({
      word: 'talen', originalMeaning: 'estrella', formName: 'plural',
    });
  });

  it('responde null a una búsqueda con término inválido', async () => {
    await render();

    await fire('widget:search', '');

    expect(onSearch).not.toHaveBeenCalled();
    expect(harness.emitMock).toHaveBeenCalledWith('widget:search-result', null);
  });

  it('responde null aunque el handler de búsqueda lance', async () => {
    onSearch.mockImplementation(() => { throw new Error('storage roto'); });
    await render();

    await fire('widget:search', 'talen');

    expect(harness.emitMock).toHaveBeenCalledWith('widget:search-result', null);
  });

  it('responde null con el resultado real de la búsqueda', async () => {
    const entry = { ID: '1', Raíz: 'tal', Léxema: ['talen'], Significado: ['estrella'], Categoría: 'sustantivo' } as unknown as LexiconEntry;
    onSearch.mockReturnValue(entry);
    await render();

    await fire('widget:search', 'estrella');

    expect(harness.emitMock).toHaveBeenCalledWith('widget:search-result', entry);
  });

  it('responde [] a una petición de flexión con entrada inválida', async () => {
    await render();

    await fire('main:inflect-request', null);
    await fire('main:inflect-request', { Categoría: 'sustantivo' });

    expect(onInflectRequest).not.toHaveBeenCalled();
    expect(harness.emitMock).toHaveBeenCalledWith('main:inflect-result', []);
  });

  it('responde [] aunque el handler de flexión lance', async () => {
    onInflectRequest.mockImplementation(() => { throw new Error('perfil roto'); });
    await render();

    await fire('main:inflect-request', { Categoría: 'sustantivo', Léxema: ['talen'], Significado: ['estrella'] });

    expect(harness.emitMock).toHaveBeenCalledWith('main:inflect-result', []);
  });
});
