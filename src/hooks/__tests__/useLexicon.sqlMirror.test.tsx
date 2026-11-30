/**
 * useLexicon.sqlMirror.test.tsx — contrato del espejo SQLite en Tauri.
 *
 * localStorage es la escritura principal, así que un fallo del espejo no
 * revierte la operación; pero tragar el rejection con `.catch(console.error)`
 * anunciaba éxito mientras la copia persistente quedaba desactualizada (y el
 * arranque siguiente hidrata desde SQLite). El contrato exige notificar error.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { useLexicon } from '../useLexicon';
import type { LexiconData, NewLexiconEntry } from '../../types';
import { saveLexicon, deleteLexicon as sqlDeleteLexicon } from '../../services/sqlStorage';
import {
  getDefaultGrammarManifest, getDefaultInflectionProfile, getDefaultNeographyProfile, getDefaultProfile,
} from '../../services/normalize';

vi.mock('../../services/sqlStorage', () => ({
  isTauri: () => true,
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
const MIRROR_ERROR = 'base de datos local';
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

const newEntry = (): NewLexiconEntry => ({
  Raíz: 'KAL',
  Léxema: ['kal'],
  Categoría: 'sustantivo',
  Significado: ['piedra'],
} as NewLexiconEntry);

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

const render = async (): Promise<void> => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  await act(async () => { root.render(<Probe />); });
};

/** Permite que los `.catch` encadenados del espejo se ejecuten antes de asertar. */
const flushMirror = async (): Promise<void> => {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
};

beforeEach(() => {
  notifications.length = 0;
  localStorage.clear();
  localStorage.setItem(`${PREFIX}list`, JSON.stringify(['Primero']));
  localStorage.setItem(`${PREFIX}Primero`, JSON.stringify(buildLexicon()));
  localStorage.setItem(`${PREFIX}active`, 'Primero');
  vi.mocked(saveLexicon).mockReset().mockResolvedValue();
  vi.mocked(sqlDeleteLexicon).mockReset().mockResolvedValue();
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

describe('espejo SQLite — fallos visibles', () => {
  it('saveChanges notifica el fallo del espejo sin negar la escritura local', async () => {
    vi.mocked(saveLexicon).mockRejectedValueOnce(new Error('database locked'));
    await render();

    let saved = false;
    act(() => { saved = latest!.saveChanges(); });
    await flushMirror();

    expect(saved).toBe(true);
    expect(localStorage.getItem(`${PREFIX}Primero`)).not.toBeNull();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain(MIRROR_ERROR);
  });

  it('addWordAndSave notifica el fallo del espejo de la ruta del widget', async () => {
    vi.mocked(saveLexicon).mockRejectedValueOnce(new Error('database full'));
    await render();

    let saved = false;
    act(() => { saved = latest!.addWordAndSave(newEntry()); });
    await flushMirror();

    expect(saved).toBe(true);
    expect(JSON.parse(localStorage.getItem(`${PREFIX}Primero`)!).entries).toHaveLength(1);
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain(MIRROR_ERROR);
  });

  it('deleteLexicon notifica el fallo del espejo al borrar', async () => {
    vi.mocked(sqlDeleteLexicon).mockRejectedValueOnce(new Error('database locked'));
    await render();

    let deleted = false;
    act(() => { deleted = latest!.deleteLexicon('Primero'); });
    await flushMirror();

    expect(deleted).toBe(true);
    expect(localStorage.getItem(`${PREFIX}Primero`)).toBeNull();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].type).toBe('error');
    expect(notifications[0].message).toContain(MIRROR_ERROR);
  });

  it('no notifica nada cuando el espejo se escribe correctamente', async () => {
    await render();

    act(() => { latest!.saveChanges(); });
    await flushMirror();

    expect(notifications).toEqual([]);
  });
});
