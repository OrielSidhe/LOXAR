/**
 * workbenchAuditPanel.test.tsx — Regresión: el flujo de generación de pool
 * fonético → asignación semántica → auditoría (LexiconAuditPanel) existía en
 * código pero no había ningún punto de la UI que lo montara: `useWorkQueue`
 * calculaba `auditPreview` y el panel se quedaba sin importar.
 *
 * Cubre:
 *  - el pool revisado se renderiza y se puede aprobar en su totalidad;
 *  - se puede rechazar una palabra individual y volver al workbench;
 *  - sin pool, el botón «Generar pool de palabras» del perfil dispara la
 *    generación (antes no existía ningún control que lo llamara).
 *
 * Environment: jsdom manual (igual que appTabContent.test.tsx).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import type {
  GenerationMode,
  GenerativeProfile,
  GrammarManifest,
  LexiconEntry,
  MissingWord,
} from '../../types';
import type { AssignedWord } from '../../types/coreLexicon';
import WorkbenchRightPanel from '../WorkbenchRightPanel';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => {
      root.unmount();
    });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
});

const PROFILE: GenerativeProfile = {
  consonants: [],
  vowels: [],
  syllableStructures: [],
  consonantClusters: [],
  vowelClusters: [],
  sampleText: '',
  grammarNotes: '',
  derivationalAffixes: [],
};

const MANIFEST = {} as GrammarManifest; // solo se pasa a los hijos mockeados/no usados

const WORDS: AssignedWord[] = [
  { form: 'tami', concept: 'water', category: 'Naturaleza', semanticField: 'substances', status: 'pending' },
  { form: 'koru', concept: 'to eat', category: 'Verbs of State', semanticField: 'consumption', status: 'pending' },
];

interface RenderOptions {
  auditPreview?: AssignedWord[];
  isGeneratingPool?: boolean;
}

const renderPanel = (options: RenderOptions = {}) => {
  const spies = {
    onGeneratePool: vi.fn(),
    onApproveAudit: vi.fn(),
    onEditAudit: vi.fn(),
    onRejectAudit: vi.fn(),
    onBackFromAudit: vi.fn(),
  };

  const props = {
    suggestions: [] as MissingWord[],
    listName: '',
    onClose: vi.fn(),
    onAddManually: vi.fn(),
    onGenerateAI: vi.fn(),
    isLoading: false,
    activeMetadata: null,
    onSelectList: vi.fn(),
    onAnalyzeList: vi.fn(),
    generativeProfile: PROFILE,
    generativeLexicon: [] as LexiconEntry[],
    onSaveGenerativeProfile: vi.fn(),
    showNotification: vi.fn(),
    onEnqueue: vi.fn(),
    onGenerateBatch: vi.fn(),
    generationModes: [] as GenerationMode[],
    manifest: MANIFEST,
    onSyncPhonology: vi.fn(),
    auditPreview: options.auditPreview ?? [],
    isGeneratingPool: options.isGeneratingPool ?? false,
    ...spies,
  };

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });

  act(() => {
    root.render(<WorkbenchRightPanel {...props} />);
  });

  return { container, ...spies };
};

const click = async (element: HTMLElement) => {
  await act(async () => {
    element.click();
    await flush();
  });
};

describe('WorkbenchRightPanel — flujo de pool + auditoría', () => {
  it('renderiza la revisión del pool y aprueba todas las palabras', async () => {
    const { container, onApproveAudit } = renderPanel({ auditPreview: WORDS });

    expect(container.textContent).toContain('Auditoría de Pool Generado');
    expect(container.textContent).toContain('tami');
    expect(container.textContent).toContain('koru');

    const approve = Array.from(container.querySelectorAll('button')).find(b =>
      /Aprobar Todas \(2\)/.test(b.textContent ?? '')
    );
    expect(approve).toBeDefined();

    await click(approve!);

    expect(onApproveAudit).toHaveBeenCalledTimes(1);
    const approved = onApproveAudit.mock.calls[0][0] as AssignedWord[];
    expect(approved).toHaveLength(2);
    expect(approved.every(w => w.status === 'approved')).toBe(true);
    expect(approved.map(w => w.form)).toEqual(['tami', 'koru']);
  });

  it('rechaza una palabra individual y vuelve al workbench', async () => {
    const { container, onRejectAudit, onBackFromAudit } = renderPanel({ auditPreview: WORDS });

    const reject = Array.from(container.querySelectorAll('button')).find(b =>
      /Rechazar Todo/.test(b.textContent ?? '')
    );
    expect(reject).toBeDefined();

    await click(reject!);
    expect(onRejectAudit).toHaveBeenCalledWith(0);
    expect(onRejectAudit).toHaveBeenCalledWith(1);

    const back = Array.from(container.querySelectorAll('button')).find(b =>
      /Volver al Workbench/.test(b.textContent ?? '')
    );
    expect(back).toBeDefined();
    await click(back!);
    expect(onBackFromAudit).toHaveBeenCalledTimes(1);
  });

  it('sin pool, el perfil generativo expone el botón que dispara la generación', async () => {
    const { container, onGeneratePool } = renderPanel({ auditPreview: [] });

    const profileTab = Array.from(container.querySelectorAll('button')).find(b =>
      /Perfil Generativo/.test(b.textContent ?? '')
    );
    expect(profileTab).toBeDefined();
    await click(profileTab!);

    const generate = Array.from(container.querySelectorAll('button')).find(b =>
      /Generar pool de palabras/.test(b.textContent ?? '')
    );
    expect(generate).toBeDefined();

    await click(generate!);
    expect(onGeneratePool).toHaveBeenCalledTimes(1);
  });
});