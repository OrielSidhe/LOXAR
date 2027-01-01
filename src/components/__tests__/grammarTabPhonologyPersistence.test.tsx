/**
 * grammarTabPhonologyPersistence.test.tsx — FIX uso real (fonología).
 *
 * Síntoma de Arturo: en Fonología, «Extraer del léxico» no hacía nada visible.
 * Causa: GrammarTab reseteaba su estado local de edición ante CADA cambio de
 * identidad de la prop `manifest`, y el padre entrega objetos nuevos (copias
 * re-normalizadas del mismo contenido) en renders ordinarios. La extracción se
 * escribía en ese estado local y el siguiente render la borraba.
 *
 * Este test reproduce el escenario: extrae, luego el padre vuelve a entregar el
 * mismo manifiesto con identidad nueva, y la extracción debe seguir visible.
 *
 * Environment: jsdom montado a mano (mismo patrón que grammarPhonologyPanel).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import { useState } from 'react';
import GrammarTab from '../GrammarTab';
import { getDefaultGrammarManifest, normalizeGrammarManifest } from '../../services/normalize';
import type { GrammarManifest, LexiconEntry } from '../../types';

vi.mock('../../services/geminiService', () => ({
  isAiAvailable: () => Promise.resolve(false),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const lexicon: LexiconEntry[] = [
  { ID: '1', Raíz: 'kal', Léxema: ['kala'], Categoría: 'sustantivo', Significado: ['perro'], extraData: {} },
  { ID: '2', Raíz: 'tin', Léxema: ['tini'], Categoría: 'verbo', Significado: ['correr'], extraData: {} },
  { ID: '3', Raíz: 'sor', Léxema: ['soro'], Categoría: 'sustantivo', Significado: ['sol'], extraData: {} },
];

const mounts: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

let deliverFreshCopy: () => void = () => undefined;

/** Arnés tipo App: guarda el manifiesto y puede re-entregarlo re-normalizado. */
const Harness = () => {
  const [manifest, setManifest] = useState<GrammarManifest>(() => getDefaultGrammarManifest());
  deliverFreshCopy = () => setManifest((prev) => normalizeGrammarManifest(prev));
  return (
    <GrammarTab
      manifest={manifest}
      onSave={(m) => setManifest(m)}
      lexicon={lexicon}
      conlangName="Prueba"
      activeModule="phonology"
      onModuleChange={() => undefined}
      showNotification={() => undefined}
    />
  );
};

afterEach(() => {
  while (mounts.length > 0) {
    const { root, container } = mounts.pop()!;
    act(() => {
      root.unmount();
    });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
});

describe('GrammarTab — la extracción fonológica sobrevive a los renders (FIX uso real)', () => {
  it('no borra la extracción cuando el padre re-entrega el mismo manifiesto con otra identidad', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounts.push({ root, container });
    await act(async () => {
      root.render(<Harness />);
      await flush();
    });

    const button = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Extraer del léxico',
    ) as HTMLButtonElement | undefined;
    expect(button).toBeDefined();
    await act(async () => {
      button!.click();
      await flush();
    });

    const consonantsInput = () =>
      container.querySelector('input[placeholder^="p, t, k"]') as HTMLInputElement;
    expect(consonantsInput().value).toBe('k, l, n, r, s, t');
    expect(container.querySelector('[data-testid="phonology-extraction-summary"]')?.textContent)
      .toContain('Extraído de 3 formas');

    // El padre re-entrega el MISMO contenido con identidad nueva (re-parse de
    // Zod), dos veces: es lo que pasaba en cada render de la app real.
    await act(async () => {
      deliverFreshCopy();
      await flush();
    });
    await act(async () => {
      deliverFreshCopy();
      await flush();
    });

    expect(consonantsInput().value).toBe('k, l, n, r, s, t');
    expect(container.querySelector('[data-testid="phonology-extraction-summary"]')?.textContent)
      .toContain('Extraído de 3 formas');
  });
});
