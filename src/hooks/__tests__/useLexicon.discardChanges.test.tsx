/**
 * useLexicon.discardChanges.test.tsx — contrato del cambio de léxico con
 * cambios sin guardar.
 *
 * Antes, `setActiveLexicon` decidía con `window.confirm`, que en el webview de
 * Tauri no es un diálogo fiable: no bloquea ni devuelve resultado, así que el
 * cambio ocurría sin aviso y sin forma de cancelar.
 *
 * Contrato: con cambios sin guardar se pide confirmación mostrando el léxico
 * actual y el destino; sólo se cambia al confirmar, cancelar no muta nada, un
 * nombre inexistente no cambia de léxico y sin cambios sin guardar el cambio
 * es directo.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon } from '../useLexicon';
import type { LexiconData, LexiconEntry } from '../../types';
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

const buildEntry = (): LexiconEntry => ({
  ID: '1',
  Raíz: 'fuego',
  Léxema: ['fuego'],
  Categoría: 'sustantivo',
  Significado: ['fire'],
  extraData: {},
});

const buildLexicon = (name: string): LexiconData => ({
  entries: [buildEntry()],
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
  localStorage.setItem(LIST_KEY, JSON.stringify(['Primero', 'Segundo']));
  localStorage.setItem(`${PREFIX}Primero`, JSON.stringify(buildLexicon('Primero')));
  localStorage.setItem(`${PREFIX}Segundo`, JSON.stringify(buildLexicon('Segundo')));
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

describe('setActiveLexicon con cambios sin guardar', () => {
  it('no cambia de léxico hasta confirmar y muestra el destino pendiente', () => {
    render();

    const entry = latest!.activeLexicon[0];
    act(() => {
      latest!.editWord(entry.ID, { ...entry, Significado: ['fuego cambiado'] });
    });
    expect(latest!.isDirty).toBe(true);

    act(() => { latest!.setActiveLexicon('Segundo'); });

    expect(latest!.activeLexiconName).toBe('Primero');
    expect(latest!.isDirty).toBe(true);
    expect(latest!.pendingLexiconSwitch).toBe('Segundo');

    act(() => { latest!.confirmDiscardLexiconSwitch(); });

    expect(latest!.activeLexiconName).toBe('Segundo');
    expect(latest!.pendingLexiconSwitch).toBeNull();
    expect(latest!.isDirty).toBe(false);
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Segundo');
  });

  it('cancelar conserva el léxico actual y sus cambios sin guardar', () => {
    render();

    const entry = latest!.activeLexicon[0];
    act(() => {
      latest!.editWord(entry.ID, { ...entry, Significado: ['fuego cambiado'] });
    });

    act(() => { latest!.setActiveLexicon('Segundo'); });
    expect(latest!.pendingLexiconSwitch).toBe('Segundo');

    act(() => { latest!.cancelDiscardLexiconSwitch(); });

    expect(latest!.activeLexiconName).toBe('Primero');
    expect(latest!.isDirty).toBe(true);
    expect(latest!.pendingLexiconSwitch).toBeNull();
  });

  it('sin cambios sin guardar cambia directo, sin modal ni estado pendiente', () => {
    render();
    expect(latest!.isDirty).toBe(false);

    act(() => { latest!.setActiveLexicon('Segundo'); });

    expect(latest!.activeLexiconName).toBe('Segundo');
    expect(latest!.pendingLexiconSwitch).toBeNull();
    expect(latest!.isDirty).toBe(false);
    expect(localStorage.getItem(`${PREFIX}active`)).toBe('Segundo');
  });

  it('un nombre inexistente no cambia de léxico ni deja estado pendiente', () => {
    render();

    act(() => { latest!.setActiveLexicon('Inexistente'); });

    expect(latest!.activeLexiconName).toBe('Primero');
    expect(latest!.pendingLexiconSwitch).toBeNull();
  });

  it('confirmar un destino válido después de cancelar no reabre el pedido', () => {
    render();

    const entry = latest!.activeLexicon[0];
    act(() => {
      latest!.editWord(entry.ID, { ...entry, Significado: ['fuego cambiado'] });
    });

    act(() => { latest!.setActiveLexicon('Segundo'); });
    act(() => { latest!.cancelDiscardLexiconSwitch(); });
    act(() => { latest!.confirmDiscardLexiconSwitch(); });

    expect(latest!.activeLexiconName).toBe('Primero');
    expect(latest!.isDirty).toBe(true);
    expect(latest!.pendingLexiconSwitch).toBeNull();
  });
});