// @vitest-environment jsdom
/**
 * GrammarTabModals.test.tsx — CLN/P1: contrato de props puente sin `any`.
 *
 * Fija que el puente tipado entrega la gramática flexible del importador, la notificación
 * y el manifiesto del asistente a los handlers reales de GrammarTab/App.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { GrammarManifest } from '../../types';
import type { FlexibleGrammar } from '../../types/grammar-flexible';
import { getDefaultGrammarManifest } from '../../services/normalize';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

const fixtures = vi.hoisted(() => ({ grammar: undefined as unknown, manifest: undefined as unknown }));

vi.mock('../GrammarImporterModal', () => ({
  __esModule: true,
  default: ({
    onSaveFlexibleGrammar,
    showNotification,
    onOpenAiSettings,
    existingNotes,
  }: {
    onSaveFlexibleGrammar: (grammar: unknown) => void;
    showNotification: (message: string, type: 'success' | 'error') => void;
    onOpenAiSettings?: () => void;
    existingNotes: string;
  }) => {
    const isFlexibleGrammar = (value: unknown): value is FlexibleGrammar =>
      typeof value === 'object' && value !== null && 'id' in value && 'rawText' in value;
    return (
      <div data-testid="importer" data-notes={existingNotes}>
        <button
          data-testid="save-flex"
          onClick={() => { if (isFlexibleGrammar(fixtures.grammar)) onSaveFlexibleGrammar(fixtures.grammar); }}
        >
          Guardar
        </button>
        <button data-testid="notify" onClick={() => showNotification('aviso', 'success')}>Avisar</button>
        <button data-testid="ai-settings" onClick={() => onOpenAiSettings?.()}>Ajustes</button>
      </div>
    );
  },
}));

vi.mock('../GrammarWizard', () => ({
  __esModule: true,
  default: ({ open, onApply }: { open: boolean; onApply: (manifest: unknown) => void }) => {
    const isManifest = (value: unknown): value is GrammarManifest =>
      typeof value === 'object' && value !== null && 'meta' in value && 'typology' in value;
    return (
      <div data-testid="wizard" data-open={open}>
        <button
          data-testid="apply-wizard"
          onClick={() => { if (isManifest(fixtures.manifest)) onApply(fixtures.manifest); }}
        >
          Aplicar
        </button>
      </div>
    );
  },
}));

import GrammarTabModals, { type GrammarTabModalsProps } from '../GrammarTabModals';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(() => {
  for (const { root, container } of mounts.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
  fixtures.grammar = undefined;
  fixtures.manifest = undefined;
});

const render = async (overrides: Partial<GrammarTabModalsProps> = {}): Promise<HTMLDivElement> => {
  const props: GrammarTabModalsProps = {
    isImporterOpen: true,
    isWizardOpen: true,
    conlangName: 'Ilmuria',
    existingNotes: 'notas previas',
    onSaveFlexibleGrammar: () => {},
    onCloseImporter: () => {},
    showNotification: () => {},
    onApplyWizard: () => {},
    onCloseWizard: () => {},
    onOpenAiSettings: () => {},
    ...overrides,
  };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  await act(async () => {
    root.render(<GrammarTabModals {...props} />);
  });
  // El importador es un chunk lazy: resolver la importación mockeada antes de consultar el DOM.
  await act(async () => { await Promise.resolve(); });
  return container;
};

const click = async (container: HTMLElement, testId: string): Promise<void> => {
  const button = container.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  if (!button) throw new Error(`No se encontró el botón ${testId}`);
  await act(async () => { button.click(); });
};

describe('GrammarTabModals', () => {
  it('entrega la gramática flexible tipada al handler de GrammarTab', async () => {
    const grammar: FlexibleGrammar = {
      id: 'grammar-1',
      name: 'Prueba',
      storageMode: 'raw',
      rawText: 'reglas',
      computationalRules: { inflection: [], wordOrder: [] },
      lastModified: 1,
    };
    fixtures.grammar = grammar;
    const onSaveFlexibleGrammar = vi.fn();
    const container = await render({ onSaveFlexibleGrammar });
    await click(container, 'save-flex');
    expect(onSaveFlexibleGrammar).toHaveBeenCalledWith(grammar);
  });

  it('propaga notificaciones, notas y apertura de ajustes sin tragarse los toasts', async () => {
    const showNotification = vi.fn();
    const onOpenAiSettings = vi.fn();
    const container = await render({ showNotification, onOpenAiSettings });
    expect(container.querySelector('[data-testid="importer"]')?.getAttribute('data-notes')).toBe('notas previas');
    await click(container, 'notify');
    await click(container, 'ai-settings');
    expect(showNotification).toHaveBeenCalledWith('aviso', 'success');
    expect(onOpenAiSettings).toHaveBeenCalledOnce();
  });

  it('entrega el manifiesto del wizard al handler tipado', async () => {
    const manifest = getDefaultGrammarManifest();
    fixtures.manifest = manifest;
    const onApplyWizard = vi.fn();
    const container = await render({ onApplyWizard, conlangName: 'Ilmuria' });
    expect(container.querySelector('[data-testid="wizard"]')?.getAttribute('data-open')).toBe('true');
    await click(container, 'apply-wizard');
    expect(onApplyWizard).toHaveBeenCalledWith(manifest);
  });
});
