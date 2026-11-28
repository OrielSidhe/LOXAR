/**
 * useLexicon.saveChanges.test.tsx — contrato de `saveChanges`: devuelve si la
 * escritura en localStorage se completó, para que el handler que anuncia
 * "Cambios guardados." no pueda dar éxito falso ante un fallo de cuota.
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

describe('saveChanges — resultado observable de la persistencia', () => {
  it('devuelve true y persiste el léxico activo cuando la escritura funciona', () => {
    render();

    let saved = false;
    act(() => { saved = latest!.saveChanges(); });

    expect(saved).toBe(true);
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Primero');
    expect(localStorage.getItem(`${PREFIX}Primero`)).not.toBeNull();
    expect(notifications).toEqual([]);
  });

  it('devuelve false y notifica el error cuando falla la escritura', () => {
    render();
    const backing = localStorage;
    const brokenStorage = {
      getItem: (key: string) => backing.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === `${PREFIX}Primero`) throw new Error('QuotaExceededError');
        backing.setItem(key, value);
      },
      removeItem: (key: string) => backing.removeItem(key),
      clear: () => backing.clear(),
      key: (index: number) => backing.key(index),
      get length() { return backing.length; },
    } as unknown as Storage;
    globalThis.localStorage = brokenStorage;

    let saved = true;
    try {
      act(() => { saved = latest!.saveChanges(); });
    } finally {
      globalThis.localStorage = backing;
    }

    expect(saved).toBe(false);
    expect(notifications).toEqual([{ message: 'Error al guardar los cambios.', type: 'error' }]);
  });
});
