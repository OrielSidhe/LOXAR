/**
 * useLexicon.upsertLexiconData.test.tsx — contrato de la persistencia al
 * restaurar un proyecto con varios léxicos.
 *
 * Antes, `upsertLexiconData` calculaba la clave `list` desde `state.lexicons`
 * del closure. Como `setState` es asíncrono, al llamarla en bucle desde
 * `restoreProjectFromPath` TODAS las iteraciones veían el mismo estado viejo:
 * la lista persistida terminaba con el último léxico solamente y los anteriores
 * desaparecían al recargar. Además, escribía después de mutar el estado y
 * tragaba el rejection: un fallo de cuota dejaba un proyecto a medias en
 * memoria mientras la apertura seguía anunciando éxito.
 *
 * Contrato: la lista se acumula desde el almacenamiento real (no del closure
 * obsoleto), se deduplica, y cualquier fallo de escritura se propaga ANTES de
 * tocar el estado para que el caller pueda abortar sin estado a medias.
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
const LIST_KEY = `${PREFIX}list`;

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
  latest = useLexicon(() => undefined, vi.fn(), vi.fn());
  return <div />;
};

const render = (): void => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  act(() => { root.render(<Probe />); });
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(LIST_KEY, JSON.stringify(['Primero']));
  localStorage.setItem(`${PREFIX}Primero`, JSON.stringify(buildLexicon('Primero')));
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

const storedList = (): string[] => JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]') as string[];

describe('upsertLexiconData — lista persistida y atomicidad', () => {
  it('acumula todos los léxicos de un bucle de restauración sin perder los anteriores', () => {
    render();

    act(() => {
      latest!.upsertLexiconData('Segundo', buildLexicon('Segundo'));
      latest!.upsertLexiconData('Tercero', buildLexicon('Tercero'));
    });

    expect(storedList()).toEqual(['Primero', 'Segundo', 'Tercero']);
    expect(latest!.lexiconNames).toEqual(['Primero', 'Segundo', 'Tercero']);
    expect(localStorage.getItem(`${PREFIX}Segundo`)).not.toBeNull();
    expect(localStorage.getItem(`${PREFIX}Tercero`)).not.toBeNull();
  });

  it('no duplica un léxico ya presente en la lista', () => {
    render();

    act(() => { latest!.upsertLexiconData('Primero', buildLexicon('Primero')); });

    expect(storedList()).toEqual(['Primero']);
  });

  it('propaga el fallo de escritura sin mutar el estado ni dejar la lista a medias', () => {
    render();
    const backing = localStorage;
    const brokenStorage = {
      getItem: (key: string) => backing.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === `${PREFIX}Segundo`) throw new Error('QuotaExceededError');
        backing.setItem(key, value);
      },
      removeItem: (key: string) => backing.removeItem(key),
      clear: () => backing.clear(),
      key: (index: number) => backing.key(index),
      get length() { return backing.length; },
    } as unknown as Storage;
    globalThis.localStorage = brokenStorage;

    try {
      act(() => {
        expect(() => latest!.upsertLexiconData('Segundo', buildLexicon('Segundo'))).toThrow(
          /No se pudo restaurar el léxico "Segundo"/,
        );
      });
    } finally {
      globalThis.localStorage = backing;
    }

    expect(latest!.lexiconNames).toEqual(['Primero']);
    expect(storedList()).toEqual(['Primero']);
  });
});
