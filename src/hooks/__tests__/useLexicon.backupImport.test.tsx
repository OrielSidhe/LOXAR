/**
 * useLexicon.backupImport.test.tsx — contrato de persistencia al restaurar un
 * backup: el léxico, la lista y el puntero activo se escriben antes de anunciar
 * éxito, y una escritura fallida no deja un "active" huérfano.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon, type ImportStartResult } from '../useLexicon';
import type { LexiconData } from '../../types';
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
    successfulData: [],
    errorContent: null,
    error: undefined,
    headers: [],
    warnings: [],
    isLexiconBackup: true,
    backupData: {
      entries: [{
        ID: '1', Raíz: 'kal', Léxema: ['kal'], Categoría: 'sustantivo',
        Significado: ['piedra'], extraData: {},
      }],
      metadata: { conlangName: 'Respaldado', mainLanguage: 'Español' },
    },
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
  entries: [],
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

const withThrowingStorage = async (key: string, run: () => Promise<void>): Promise<void> => {
  const backing = globalThis.localStorage;
  const brokenStorage = {
    getItem: (name: string) => backing.getItem(name),
    setItem: (name: string, value: string) => {
      if (name === key) throw new Error('QuotaExceededError');
      backing.setItem(name, value);
    },
    removeItem: (name: string) => backing.removeItem(name),
    clear: () => backing.clear(),
    key: (index: number) => backing.key(index),
    get length() { return backing.length; },
  } as unknown as Storage;
  globalThis.localStorage = brokenStorage;
  try {
    await run();
  } finally {
    globalThis.localStorage = backing;
  }
};

beforeEach(() => {
  notifications.length = 0;
  localStorage.clear();
  localStorage.setItem(`${PREFIX}list`, JSON.stringify(['Primero']));
  localStorage.setItem(`${PREFIX}Primero`, JSON.stringify(buildLexicon()));
  localStorage.setItem(`${PREFIX}active`, 'Primero');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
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

describe('startImportProcess — backup persistido antes de anunciar éxito', () => {
  it('devuelve completed y persiste léxico, lista y activo cuando la escritura funciona', async () => {
    render();

    let result: ImportStartResult | undefined;
    await act(async () => { result = await latest!.startImportProcess('backup-json'); });

    expect(result).toEqual({ completed: true });
    expect(localStorage.getItem(`${PREFIX}Respaldado`)).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(`${PREFIX}list`) || '[]')).toEqual(['Primero', 'Respaldado']);
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Respaldado');
    expect(latest!.importState.step).toBe('idle');
    expect(notifications).toEqual([{
      message: 'Léxico "Respaldado" importado exitosamente con 1 entradas.',
      type: 'success',
    }]);
  });

  it('si falla la escritura, no anuncia éxito y conserva el activo y la lista anteriores', async () => {
    render();

    let result: ImportStartResult | undefined;
    await withThrowingStorage(`${PREFIX}Respaldado`, async () => {
      await act(async () => { result = await latest!.startImportProcess('backup-json'); });
    });

    expect(result?.completed).toBe(false);
    expect(result?.error).toBe('No se pudo guardar el léxico importado.');
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Primero');
    expect(JSON.parse(localStorage.getItem(`${PREFIX}list`) || '[]')).toEqual(['Primero']);
    expect(localStorage.getItem(`${PREFIX}Respaldado`)).toBeNull();
    expect(latest!.importState.step).toBe('error');
    expect(latest!.lexiconNames).toEqual(['Primero']);
    expect(notifications).toEqual([]);
  });
});
