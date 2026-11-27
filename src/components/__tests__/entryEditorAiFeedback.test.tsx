// @vitest-environment jsdom
/**
 * entryEditorAiFeedback.test.tsx — contrato de feedback ante fallo de IA.
 *
 * `useAiHandlers` convierte fallos del proveedor (sin clave, sin red, cuota)
 * en `null`. Si el editor ignora ese `null`, los botones «Generar» y
 * «Completar con IA» giran y terminan sin aviso. Estos tests disparan el click
 * real y exigen notificación de error + banner de error en ambos handlers.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';

type MockProps = Record<string, unknown>;

vi.mock('../EntryEditorHeader', () => ({ __esModule: true, default: () => <div /> }));
vi.mock('../EntryEditorCompleteModeNav', () => ({ __esModule: true, default: () => <div /> }));
vi.mock('../EntryEditorCompleteWarning', () => ({ __esModule: true, default: () => <div /> }));
vi.mock('../EntryEditorAiBanner', () => ({
  __esModule: true,
  default: (props: MockProps) => {
    const banner = props.aiBanner as { success: boolean; message?: string } | null;
    return (
      <div
        data-testid="ai-banner"
        data-success={banner ? String(banner.success) : ''}
        data-message={banner?.message ?? ''}
      />
    );
  },
}));
vi.mock('../EntryEditorForm', () => ({
  __esModule: true,
  default: (props: MockProps) => (
    <div>
      <button data-testid="gen" onClick={() => void (props.onAiGenerate as () => Promise<void>)()}>Generar</button>
      <button data-testid="complete" onClick={() => void (props.onAiComplete as () => Promise<void>)()}>Completar</button>
    </div>
  ),
}));

import EntryEditor from '../EntryEditor';
import type { GenerationMode } from '../../types';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let container: HTMLDivElement;
let root: Root;

function makeProps(overrides: Partial<ComponentProps<typeof EntryEditor>> = {}): ComponentProps<typeof EntryEditor> {
  const base: ComponentProps<typeof EntryEditor> = {
    mode: 'add',
    onModeChange: () => {},
    incompleteCount: 0,
    incompleteIndex: 0,
    onNavigateIncomplete: () => {},
    onLookup: () => {},
    onAddWord: () => {},
    onUpdateWord: () => {},
    onAiCompleteEntry: async () => null,
    onAiGenerateRootAndLexeme: async () => null,
    onCorrectSignificado: async (s: string) => s,
    showNotification: () => {},
    setIsLoading: () => {},
    setLoadingMessage: () => {},
    customCategories: [],
    onAddCustomCategory: () => {},
    activeMetadata: null,
    generationModes: ['generative' as GenerationMode],
    onGenerationModesChange: () => {},
    initialDataForAdd: { Significado: ['bosque'], Categoría: 'sustantivo' },
  };
  return { ...base, ...overrides };
}

async function render(props: ComponentProps<typeof EntryEditor>): Promise<void> {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<EntryEditor {...props} />);
    await flush();
  });
}

async function click(testId: string): Promise<void> {
  const button = container.querySelector(`[data-testid="${testId}"]`);
  if (!button) throw new Error(`No se encontró el botón ${testId}`);
  await act(async () => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
}

function banner(): HTMLElement {
  const element = container.querySelector('[data-testid="ai-banner"]');
  if (!element) throw new Error('No se encontró el banner de IA');
  return element as HTMLElement;
}

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
});

describe('EntryEditor: feedback visible ante null de IA', () => {
  it('notifica error y muestra banner al fallar "Generar"', async () => {
    const showNotification = vi.fn();
    await render(makeProps({ showNotification, onAiGenerateRootAndLexeme: async () => null }));

    await click('gen');

    expect(showNotification).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith(
      'No se pudo generar raíz y léxema con IA. Revisá la configuración del proveedor.',
      'error',
    );
    expect(banner().getAttribute('data-success')).toBe('false');
    expect(banner().getAttribute('data-message')).toContain('No se pudo generar');
  });

  it('notifica error y muestra banner al fallar "Completar con IA"', async () => {
    const showNotification = vi.fn();
    await render(makeProps({ showNotification, onAiCompleteEntry: async () => null }));

    await click('complete');

    expect(showNotification).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith(
      'No se pudo completar la entrada con IA. Revisá la configuración del proveedor.',
      'error',
    );
    expect(banner().getAttribute('data-success')).toBe('false');
    expect(banner().getAttribute('data-message')).toContain('No se pudo completar');
  });

  it('no notifica error cuando el proveedor devuelve resultado', async () => {
    const showNotification = vi.fn();
    await render(makeProps({
      showNotification,
      onAiGenerateRootAndLexeme: async () => ({ raiz: 'BSK', lexema: 'boskel' }),
    }));

    await click('gen');

    expect(showNotification).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith('Raíz y Léxema generados por IA.', 'success');
    expect(banner().getAttribute('data-success')).toBe('true');
  });
});
