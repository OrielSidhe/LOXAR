/**
 * useLexicon.delete.test.tsx — contrato de `deleteLexicon`: confirma éxito sólo
 * cuando localStorage quedó persistido; ante un fallo de escritura se revierte
 * y devuelve false en vez de perder el léxico y anunciar una eliminación falsa.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon } from '../useLexicon';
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
  parseFileContent: vi.fn(),
  processMappedData: vi.fn(),
  inferRootFromLexeme: vi.fn(),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
globalThis.localStorage = dom.window.localStorage as unknown as Storage;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PREFIX = 'conlang_lexicon_manager_';
const NAMES = ['Primero', 'Segundo'];
const notifications: Array<{ message: string; type: 'success' | 'error' }> = [];

const buildLexicon = (name: string): LexiconData => ({
  entries: [],
  profile: getDefaultProfile(),
  neography: getDefaultNeographyProfile(),
  inflection: getDefaultInflectionProfile(),
  grammar: getDefaultGrammarManifest(),
  corpus: [],
  metadata: { conlangName: name, mainLanguage: 'Español' },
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

const seed = (active: string): void => {
  localStorage.clear();
  localStorage.setItem(`${PREFIX}list`, JSON.stringify(NAMES));
  for (const name of NAMES) localStorage.setItem(`${PREFIX}${name}`, JSON.stringify(buildLexicon(name)));
  localStorage.setItem(`${PREFIX}active`, active);
};

beforeEach(() => {
  notifications.length = 0;
  seed('Primero');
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

describe('deleteLexicon — persistencia antes de anunciar éxito', () => {
  it('borra el activo, reescribe lista y activo y descarta la clave', () => {
    render();

    let deleted = true;
    act(() => { deleted = latest!.deleteLexicon('Primero'); });

    expect(deleted).toBe(true);
    expect(localStorage.getItem(`${PREFIX}Primero`)).toBeNull();
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(JSON.stringify(['Segundo']));
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Segundo');
    expect(latest!.lexiconNames).toEqual(['Segundo']);
    expect(latest!.activeLexiconName).toBe('Segundo');
    expect(latest!.activeMetadata?.conlangName).toBe('Segundo');
    expect(notifications).toEqual([]);
  });

  it('eliminar un léxico inactivo no cambia cuál está activo', () => {
    render();

    let deleted = false;
    act(() => { deleted = latest!.deleteLexicon('Segundo'); });

    expect(deleted).toBe(true);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(JSON.stringify(['Primero']));
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Primero');
    expect(latest!.activeLexiconName).toBe('Primero');
  });

  it('un léxico inexistente devuelve false y no toca el almacenamiento', () => {
    render();
    const list = localStorage.getItem(`${PREFIX}list`);
    const active = localStorage.getItem(`${PREFIX}active`);

    let deleted = true;
    act(() => { deleted = latest!.deleteLexicon('Inexistente'); });

    expect(deleted).toBe(false);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(list);
    expect(localStorage.getItem(`${PREFIX}active`)).toBe(active);
    expect(latest!.lexiconNames).toEqual(NAMES);
    expect(notifications).toEqual([]);
  });

  it('un fallo de escritura revierte lista/activo, conserva el léxico y notifica error', () => {
    render();
    // localStorage quebrado a propósito: falla la escritura del puntero activo
    // (segunda escritura), cuando la lista ya apunta al estado posterior.
    const backing = localStorage;
    const brokenStorage = {
      getItem: (key: string) => backing.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === `${PREFIX}active`) throw new Error('QuotaExceededError');
        backing.setItem(key, value);
      },
      removeItem: (key: string) => backing.removeItem(key),
      clear: () => backing.clear(),
      key: (index: number) => backing.key(index),
      get length() { return backing.length; },
    } as unknown as Storage;
    globalThis.localStorage = brokenStorage;

    let deleted = true;
    try {
      act(() => { deleted = latest!.deleteLexicon('Primero'); });
    } finally {
      globalThis.localStorage = backing;
    }

    expect(deleted).toBe(false);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(JSON.stringify(NAMES));
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Primero');
    expect(localStorage.getItem(`${PREFIX}Primero`)).not.toBeNull();
    expect(latest!.lexiconNames).toEqual(NAMES);
    expect(latest!.activeLexiconName).toBe('Primero');
    expect(notifications).toEqual([{
      message: 'No se pudo eliminar el léxico: error al guardar los cambios.',
      type: 'error',
    }]);
  });

  it('borrar el último léxico deja el activo nulo', () => {
    localStorage.clear();
    localStorage.setItem(`${PREFIX}list`, JSON.stringify(['Unico']));
    localStorage.setItem(`${PREFIX}Unico`, JSON.stringify(buildLexicon('Unico')));
    localStorage.setItem(`${PREFIX}active`, 'Unico');
    render();

    let deleted = false;
    act(() => { deleted = latest!.deleteLexicon('Unico'); });

    expect(deleted).toBe(true);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe('[]');
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('');
    expect(latest!.activeLexiconName).toBeNull();
  });
});
