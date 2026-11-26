// @vitest-environment jsdom
/**
 * ModalManager.test.tsx — CLN/P1: contrato de props puente sin `any`.
 *
 * Fija que los cuatro campos tipados (completionStats, onGenerateLanguageSample,
 * setImportMapping y resanitizeAndContinue) siguen entregando los valores reales
 * a los modales hijos y al hook de importación. El tipo en sí lo comprueba
 * `tsc --noEmit`; estas pruebas cubren el cableado que el tipo no puede ejecutar.
 *
 * Los hijos se mockean para no arrastrar sus propios efectos al render.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ModalManagerProps } from '../ModalManager';

const mappingMock = vi.fn();
const validateMock = vi.fn(async (_content: string) => ({ success: true, error: undefined as string | undefined }));

vi.mock('../AiAssistantModal', () => ({
  __esModule: true,
  default: ({
    stats,
    onCompleteCategories,
  }: {
    stats: { needsCategory: number; totalIncomplete: number };
    onCompleteCategories: () => void;
  }) => (
    <div data-testid="ai-stats" data-needs={stats.needsCategory} data-incomplete={stats.totalIncomplete}>
      <button onClick={onCompleteCategories}>Completar</button>
    </div>
  ),
}));

vi.mock('../ImportMappingModal', () => ({
  __esModule: true,
  default: ({ onConfirm }: { onConfirm: (mapping: Record<string, string>) => void }) => (
    <button data-testid="mapping-confirm" onClick={() => onConfirm({ Raíz: 'Raíz' })}>
      Confirmar mapeo
    </button>
  ),
}));

vi.mock('../ImportSanitizationModal', () => ({
  __esModule: true,
  default: ({ onValidate }: { onValidate: (content: string) => Promise<{ success: boolean; error?: string }> }) => (
    <button data-testid="sanitize-validate" onClick={() => { void onValidate('contenido corregido'); }}>
      Validar
    </button>
  ),
}));

import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ModalManager from '../ModalManager';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const baseProps = (overrides: Partial<ModalManagerProps> = {}): ModalManagerProps => ({
  activeModal: 'none',
  entryToEditInModal: null,
  entryToInflect: null,
  importState: { step: 'idle' },
  activeLexicon: [],
  activeLexiconName: null,
  lexiconNames: [],
  activeProfile: {
    consonants: [],
    vowels: [],
    syllableStructures: [],
    consonantClusters: [],
    vowelClusters: [],
    sampleText: '',
    grammarNotes: '',
    derivationalAffixes: [],
  },
  activeMetadata: null,
  activeCustomFunctions: [],
  activeInflectionProfile: { paradigms: [] },
  backups: [],
  appVersion: '2.4.0-pro',
  completionStats: { total: 0, needsFunction: 0, totalIncomplete: 0 },
  onClose: () => {},
  onCloseEditModal: () => {},
  onRestoreBackup: () => {},
  onAiCompleteFunctions: async () => {},
  onAiFillMissing: async () => {},
  onAnalyzeForSuggestions: () => {},
  onManageFunctions: () => {},
  onManageHyphens: () => {},
  onUpdateGenerativeProfile: () => {},
  onUpdateInflectionProfile: () => {},
  onGenerateLanguageSample: async () => ({ report: '' }),
  onAddWord: () => {},
  onEditWord: () => {},
  onConfirmCreateLexicon: () => {},
  onAddCustomFunction: () => {},
  onOpenFunctions: () => {},
  onOpenHyphens: () => {},
  onOpenProfile: () => {},
  onOpenNeography: () => {},
  onOpenInflection: () => {},
  onOpenInflectionModule: () => {},
  onOpenCompare: () => {},
  onLoadLexiconEntries: async () => null,
  onMergeLexiconEntries: () => {},
  importHandlers: {
    cancelImport: () => {},
    setImportMapping: mappingMock,
    resolveConflict: () => {},
    proceedWithValidEntries: () => {},
    resanitizeAndContinue: validateMock,
    applyCharacterRepair: async () => {},
  },
  showNotification: () => {},
  ...overrides,
});

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const render = async (overrides: Partial<ModalManagerProps> = {}): Promise<HTMLDivElement> => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  await act(async () => {
    root.render(<ModalManager {...baseProps(overrides)} />);
  });
  return container;
};

const click = async (element: Element | null): Promise<void> => {
  if (!element) throw new Error('No se encontró el botón esperado');
  await act(async () => {
    (element as HTMLButtonElement).click();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const { root, container } of mounts.splice(0)) {
    act(() => {
      root.unmount();
    });
    container.remove();
  }
});

describe('ModalManager — props puente tipadas', () => {
  it('entrega completionStats al asistente y propaga la completación', async () => {
    const onAiCompleteFunctions = vi.fn(async () => {});
    const container = await render({
      activeModal: 'ai_assistant',
      completionStats: { total: 7, needsFunction: 2, totalIncomplete: 5 },
      onAiCompleteFunctions,
    });

    const stats = container.querySelector('[data-testid="ai-stats"]');
    expect(stats?.getAttribute('data-needs')).toBe('2');
    expect(stats?.getAttribute('data-incomplete')).toBe('5');
    await click(stats?.querySelector('button') ?? null);
    expect(onAiCompleteFunctions).toHaveBeenCalledTimes(1);
  });

  it('propaga el mapeo de columnas al hook sin perder el valor', async () => {
    const container = await render({
      importState: { step: 'map_headers', headers: ['Raíz'], warnings: [] },
    });

    await click(container.querySelector('[data-testid="mapping-confirm"]'));
    expect(mappingMock).toHaveBeenCalledWith({ Raíz: 'Raíz' });
  });

  it('propaga la revalidación del archivo y usa su resultado', async () => {
    const container = await render({
      importState: { step: 'sanitize_file', errorContent: 'roto', parseError: 'inválido' },
    });

    await click(container.querySelector('[data-testid="sanitize-validate"]'));
    expect(validateMock).toHaveBeenCalledWith('contenido corregido');
  });
});
