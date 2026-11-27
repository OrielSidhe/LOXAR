/**
 * useWorkQueue.batchFeedback.test.tsx — contrato de feedback del botón «Lote IA».
 *
 * Regresión: `handleGenerateBatch` convertía cada fallo del proveedor en una
 * entrada vacía y, al terminar, anunciaba «Lote generado: N palabra(s)» con
 * estado `complete` y navegaba al workbench. Si fallaban todas, el usuario veía
 * un éxito falso y una cola llena de semillas vacías. Ahora un lote sin
 * resultados notifica el error, no encola nada y no navega; un lote parcial
 * encola sólo los resultados reales y explicita cuántos fallaron.
 *
 * Environment: jsdom manual (mismo patrón que `useProjectOperations.exportPath.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useWorkQueue } from '../useWorkQueue';
import type { GenerativeProfile, InflectionProfile, MissingWord } from '../../types';

const backend = vi.hoisted(() => ({
  generateRootAndLexeme: vi.fn(),
}));

vi.mock('../../services/geminiService', () => ({ generateRootAndLexeme: backend.generateRootAndLexeme }));
vi.mock('../../services/phoneticGenerator', () => ({ generateWordPool: vi.fn() }));
vi.mock('../../data/coreLexicon', () => ({ loadCoreLexicon: vi.fn(), assignSemantics: vi.fn() }));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };
type Queue = ReturnType<typeof useWorkQueue>;

const notifications: Notification[] = [];
const setActiveTabSpy = vi.fn();
const setAiStatusSpy = vi.fn();

const buildOptions = () => ({
  getLexiconSample: () => [],
  activeInflectionProfile: {} as InflectionProfile,
  activeLexicon: [],
  generativeProfile: {} as GenerativeProfile,
  showNotification: (message: string, type: 'success' | 'error') => { notifications.push({ message, type }); },
  setActiveTab: setActiveTabSpy,
  setAiStatus: setAiStatusSpy,
});

let latest: Queue | null = null;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const Probe = () => {
  latest = useWorkQueue(buildOptions());
  return <div />;
};

const render = (): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

const runBatch = async (items: MissingWord[]): Promise<void> => {
  await act(async () => { await latest!.handleGenerateBatch(items, ['generative']); });
};

const items: MissingWord[] = [
  { Significado: 'agua', Categoría: 'sustantivo' },
  { Significado: 'correr', Categoría: 'verbo' },
];

beforeEach(() => {
  notifications.length = 0;
  setActiveTabSpy.mockClear();
  setAiStatusSpy.mockClear();
  backend.generateRootAndLexeme.mockReset();
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('handleGenerateBatch — feedback ante fallo del proveedor', () => {
  it('si todas las llamadas lanzan, notifica error, no encola y no navega', async () => {
    backend.generateRootAndLexeme.mockRejectedValue(new Error('sin clave de proveedor'));
    render();

    await runBatch(items);

    expect(backend.generateRootAndLexeme).toHaveBeenCalledTimes(2);
    expect(latest!.workQueue).toHaveLength(0);
    expect(setActiveTabSpy).not.toHaveBeenCalled();
    expect(setAiStatusSpy).toHaveBeenLastCalledWith('error');
    expect(setAiStatusSpy).not.toHaveBeenCalledWith('complete');
    expect(notifications).toEqual([{
      message: 'No se pudo generar el lote: 2 palabra(s) sin resultado. Revisá la configuración del proveedor.',
      type: 'error',
    }]);
  });

  it('un proveedor que devuelve raíz y léxema vacíos cuenta como fallo, no como éxito', async () => {
    backend.generateRootAndLexeme.mockResolvedValue({ raiz: '', lexema: '' });
    render();

    await runBatch(items);

    expect(latest!.workQueue).toHaveLength(0);
    expect(setAiStatusSpy).not.toHaveBeenCalledWith('complete');
    expect(notifications).toEqual([{
      message: 'No se pudo generar el lote: 2 palabra(s) sin resultado. Revisá la configuración del proveedor.',
      type: 'error',
    }]);
  });

  it('un lote parcial encola sólo los resultados reales y explicita los fallos', async () => {
    backend.generateRootAndLexeme.mockImplementation((significado: string) => (
      significado === 'agua'
        ? Promise.resolve({ raiz: 'nak', lexema: 'naka' })
        : Promise.reject(new Error('cuota agotada'))
    ));
    render();

    await runBatch(items);

    expect(latest!.workQueue).toHaveLength(1);
    expect(latest!.workQueue[0]).toMatchObject({ Significado: 'agua', Raíz: 'nak', Léxema: ['naka'] });
    expect(setAiStatusSpy).toHaveBeenLastCalledWith('complete');
    expect(setActiveTabSpy).toHaveBeenCalledWith('workbench');
    expect(notifications).toEqual([{
      message: 'Lote generado: 1 palabra(s); 1 fallaron.',
      type: 'success',
    }]);
  });

  it('sin fallos conserva el mensaje de éxito y encola todas las palabras', async () => {
    backend.generateRootAndLexeme.mockImplementation((significado: string) => (
      Promise.resolve({ raiz: significado.slice(0, 3), lexema: significado })
    ));
    render();

    await runBatch(items);

    expect(latest!.workQueue).toHaveLength(2);
    expect(setAiStatusSpy).toHaveBeenLastCalledWith('complete');
    expect(setActiveTabSpy).toHaveBeenCalledWith('workbench');
    expect(notifications).toEqual([{
      message: 'Lote generado: 2 palabra(s) en la cola de trabajo.',
      type: 'success',
    }]);
  });
});
