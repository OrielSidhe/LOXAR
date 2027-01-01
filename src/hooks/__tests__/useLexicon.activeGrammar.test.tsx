/**
 * useLexicon.activeGrammar.test.tsx — FIX uso real (fonología).
 *
 * Contrato: `activeGrammar` debe ser referencialmente estable entre renders
 * mientras no cambie la gramática guardada. Antes se re-normalizaba (Zod
 * `parse` → objeto nuevo) en cada render, y GrammarTab reseteaba sus ediciones
 * locales ante cada cambio de identidad: «Extraer del léxico» parecía no hacer
 * nada porque la extracción se borraba en el siguiente render.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act, useState } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon } from '../useLexicon';
import type { GrammarManifest, LexiconData } from '../../types';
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
let bump: () => void = () => undefined;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const Probe = () => {
  const [, setTick] = useState(0);
  bump = () => setTick((n) => n + 1);
  latest = useLexicon(vi.fn(), vi.fn(), vi.fn());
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

describe('activeGrammar — estabilidad referencial (FIX uso real)', () => {
  it('mantiene la misma referencia entre renders sin cambios en la gramática guardada', () => {
    render();
    const first = latest!.activeGrammar;

    act(() => { bump(); });
    act(() => { bump(); });
    act(() => { bump(); });

    expect(latest!.activeGrammar).toBe(first);
  });

  it('produce una referencia nueva con el contenido actualizado al guardar otra gramática', () => {
    render();
    const first = latest!.activeGrammar;

    const changed: GrammarManifest = { ...first, notes: ['nota de prueba'] };
    act(() => { latest!.updateGrammarManifest(changed); });

    expect(latest!.activeGrammar).not.toBe(first);
    expect(latest!.activeGrammar.notes).toEqual(['nota de prueba']);
  });
});
