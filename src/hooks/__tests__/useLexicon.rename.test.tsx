/**
 * useLexicon.rename.test.tsx — persistencia y contrato de `renameLexicon`.
 *
 * Regresión: el rename borraba la clave localStorage anterior pero nunca
 * escribía la nueva ni actualizaba la lista/el puntero activo, mutaba el
 * objeto `metadata` del estado previo (rompiendo undo) y siempre anunciaba
 * éxito desde `useAppHandlers`, incluso cuando no se renombraba nada.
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
  localStorage.setItem(`${PREFIX}list`, JSON.stringify(['Primero', 'Segundo']));
  for (const name of ['Primero', 'Segundo']) {
    localStorage.setItem(`${PREFIX}${name}`, JSON.stringify(buildLexicon(name)));
  }
  localStorage.setItem(`${PREFIX}active`, active);
};

beforeEach(() => {
  notifications.length = 0;
  seed('Primero');
});

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => { root.unmount(); });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
  latest = null;
});

describe('renameLexicon — persistencia atómica y resultado honrado', () => {
  it('renombra el léxico activo y reescribe clave, lista y puntero activo', () => {
    const original = JSON.parse(localStorage.getItem(`${PREFIX}Primero`)!) as LexiconData;
    render();

    let renamed = false;
    act(() => { renamed = latest!.renameLexicon('Primero', 'Nuevo'); });

    expect(renamed).toBe(true);
    expect(localStorage.getItem(`${PREFIX}Primero`)).toBeNull();
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(JSON.stringify(['Nuevo', 'Segundo']));
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Nuevo');
    const stored = JSON.parse(localStorage.getItem(`${PREFIX}Nuevo`)!) as LexiconData;
    expect(stored.metadata.conlangName).toBe('Nuevo');
    expect(original.metadata.conlangName).toBe('Primero');
    expect(latest!.lexiconNames).toEqual(['Nuevo', 'Segundo']);
    expect(latest!.activeLexiconName).toBe('Nuevo');
    expect(latest!.activeMetadata?.conlangName).toBe('Nuevo');
  });

  it('renombrar un léxico inactivo no cambia cuál está activo', () => {
    render();

    let renamed = false;
    act(() => { renamed = latest!.renameLexicon('Segundo', 'Nuevo'); });

    expect(renamed).toBe(true);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(JSON.stringify(['Primero', 'Nuevo']));
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Primero');
    expect(latest!.activeLexiconName).toBe('Primero');
  });

  it('un no-op devuelve false y no toca el almacenamiento ni notifica éxito', () => {
    render();
    const before = localStorage.getItem(`${PREFIX}list`);

    let renamed = true;
    act(() => { renamed = latest!.renameLexicon('Inexistente', 'Nuevo'); });

    expect(renamed).toBe(false);
    expect(localStorage.getItem(`${PREFIX}list`)).toBe(before);
    expect(localStorage.getItem(`${PREFIX}Nuevo`)).toBeNull();
    expect(notifications).toEqual([]);
  });

  it('un nombre ya existente sigue lanzando para que el handler muestre el motivo', () => {
    render();

    act(() => {
      expect(() => latest!.renameLexicon('Primero', 'Segundo')).toThrow('Ya existe un léxico');
    });
  });
});
