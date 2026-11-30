/**
 * useLexicon.importFeedback.test.tsx — contrato de feedback de importación:
 * un mapeo o una resolución de conflictos que no incorpora ninguna entrada no
 * debe anunciar éxito ni escribir el léxico (marcándolo como sucio).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon } from '../useLexicon';
import { processMappedData } from '../../services/parser';
import type { LexiconData, NewLexiconEntry } from '../../types';
import {
  getDefaultGrammarManifest, getDefaultInflectionProfile, getDefaultNeographyProfile, getDefaultProfile,
} from '../../services/normalize';

vi.mock('../../services/sqlStorage', () => ({
  isTauri: () => false,
  listLexiconNames: vi.fn(() => Promise.resolve([])),
  loadLexicon: vi.fn(() => Promise.resolve(null)),
  saveLexicon: vi.fn(() => Promise.resolve()),
  deleteLexicon: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../services/geminiService', () => ({
  batchDetermineCategory: vi.fn(),
  generateBatchWords: vi.fn(),
  normalizeText: (value: string) => value,
}));
vi.mock('../../services/parser', () => ({
  parseFileContent: vi.fn(() => Promise.resolve({
    successfulData: [{ colA: 'hola' }],
    headers: ['colA'],
    warnings: [],
    errorContent: null,
    error: null,
    isLexiconBackup: false,
  })),
  processMappedData: vi.fn(),
  inferRootFromLexeme: vi.fn(),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
globalThis.localStorage = dom.window.localStorage as unknown as Storage;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PREFIX = 'conlang_lexicon_manager_';
const notifications: Array<{ message: string; type: 'success' | 'error' }> = [];

const buildLexicon = (): LexiconData => ({
  entries: [{ ID: '1', Raíz: 'hola', Léxema: ['hola'], Categoría: 'Sustantivo', Significado: ['hello'], extraData: {} }],
  profile: getDefaultProfile(),
  neography: getDefaultNeographyProfile(),
  inflection: getDefaultInflectionProfile(),
  grammar: getDefaultGrammarManifest(),
  corpus: [],
  metadata: { conlangName: 'Primero', mainLanguage: 'Español' },
  wordsAddedSinceSave: 0,
  customFunctions: [],
  schemaVersion: 1,
});

let latest: ReturnType<typeof useLexicon> | null = null;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const Probe = () => {
  latest = useLexicon(
    (message, type) => { notifications.push({ message, type }); },
    vi.fn(),
    vi.fn(),
  );
  return <div />;
};

const render = (): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

/** Coloca el hook en `map_headers` con una fila ya procesada por el mock. */
const enterMapping = async (processed: NewLexiconEntry[]): Promise<void> => {
  render();
  vi.mocked(processMappedData).mockReturnValue(processed);
  await act(async () => { await latest!.startImportProcess('colA\nhola'); });
  expect(latest!.importState.step).toBe('map_headers');
};

beforeEach(() => {
  notifications.length = 0;
  localStorage.clear();
  localStorage.setItem(`${PREFIX}list`, JSON.stringify(['Primero']));
  localStorage.setItem(`${PREFIX}Primero`, JSON.stringify(buildLexicon()));
  localStorage.setItem(`${PREFIX}active`, 'Primero');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(processMappedData).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('importación sin entradas nuevas — sin éxito falso', () => {
  it('mapeo con todas las filas duplicadas: notifica error y no marca el léxico como sucio', async () => {
    // Fila idéntica a la entrada existente (la normalización baja la categoría):
    // ni conflicto ni entrada nueva.
    await enterMapping([{ Raíz: 'hola', Léxema: ['hola'], Categoría: 'sustantivo', Significado: ['hello'], extraData: {} }]);

    act(() => { latest!.setImportMapping({ colA: 'Raíz' }); });

    expect(latest!.importState.step).toBe('idle');
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).not.toMatch(/0 entradas importadas/);
    expect(latest!.isDirty).toBe(false);
  });

  it('resolver todos los conflictos con «conservar»: notifica error en lugar de éxito', async () => {
    // Mismo significado/categoría, raíz distinta: conflicto sin entradas nuevas.
    await enterMapping([{ Raíz: 'adios', Léxema: ['adios'], Categoría: 'sustantivo', Significado: ['hello'], extraData: {} }]);
    act(() => { latest!.setImportMapping({ colA: 'Raíz' }); });
    expect(latest!.importState.step).toBe('resolve_conflicts');

    act(() => { latest!.resolveConflict('keep'); });

    expect(latest!.importState.step).toBe('idle');
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).not.toMatch(/0 entradas importadas/);
    expect(latest!.isDirty).toBe(false);
  });

  it('control positivo: con una entrada nueva se anuncia éxito y se persiste', async () => {
    await enterMapping([{ Raíz: 'nuevo', Léxema: ['nuevo'], Categoría: 'Verbo', Significado: ['new'], extraData: {} }]);

    act(() => { latest!.setImportMapping({ colA: 'Raíz' }); });

    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('success');
    expect(notifications[0].message).toMatch(/1 entradas importadas/);
    expect(latest!.getLexiconEntries('Primero')).toHaveLength(2);
  });
});
