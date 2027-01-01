// @vitest-environment jsdom
/**
 * ClauseProfilesPanel.test.tsx
 * ----------------------------------------------------------------------------
 * Crear una gramática desde cero por la UI: crear el perfil en blanco,
 * agregarle un enchufe con su sufijo, y borrar el perfil SOLO tras la
 * confirmación explícita (cancelar no muta nada).
 *
 * Usa el entorno jsdom de vitest (un JSDOM manual hace que react-dom no
 * registre onChange; mismo patrón que AiSettingsModal.test.tsx).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act, useState } from 'react';
import ClauseProfilesPanel from '../ClauseProfilesPanel';
import { getDefaultGrammarManifest } from '../../services/normalize';
import type { GrammarManifest } from '../../types';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];
let current: GrammarManifest = getDefaultGrammarManifest();

const Harness = () => {
  const [manifest, setManifest] = useState<GrammarManifest>(() => getDefaultGrammarManifest());
  current = manifest;
  return (
    <ClauseProfilesPanel
      manifest={manifest}
      onChange={(updates) => setManifest((prev) => ({ ...prev, ...updates }))}
    />
  );
};

async function renderPanel(): Promise<HTMLDivElement> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounts.push({ root, container });
  await act(async () => {
    root.render(<Harness />);
    await flush();
  });
  return container;
}

afterEach(async () => {
  for (const { root, container } of mounts.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
  vi.clearAllMocks();
});

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> {
  const proto = el instanceof window.HTMLSelectElement
    ? window.HTMLSelectElement.prototype
    : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  await act(async () => {
    setter?.call(el, value);
    el.dispatchEvent(new window.Event(el instanceof window.HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    await flush();
  });
}

async function click(el: HTMLButtonElement): Promise<void> {
  await act(async () => {
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
}

const buttonByText = (scope: HTMLElement, text: string) =>
  Array.from(scope.querySelectorAll('button')).find((b) => b.textContent?.trim() === text) as
    | HTMLButtonElement
    | undefined;

describe('ClauseProfilesPanel: crear una gramática desde cero', () => {
  it('sin perfiles muestra el estado vacío y crear uno en blanco lo deja listo para editar', async () => {
    const container = await renderPanel();
    expect(container.textContent).toContain('aún no tiene perfiles de cláusulas');

    await setValue(container.querySelector('#nuevo-perfil-nombre') as HTMLInputElement, 'Lengua de juguete');
    await click(buttonByText(container, 'Crear perfil en blanco')!);

    expect(current.clauseProfiles).toHaveLength(1);
    expect(current.clauseProfiles![0]).toEqual({ nombre: 'Lengua de juguete', orden: 'A V P', enchufes: {} });
    expect(container.textContent).toContain('Sin enchufes todavía');
    expect(container.textContent).toContain('Plantilla actual: A V P');
  });

  it('agregar un enchufe con sufijo lo guarda en el perfil y su fila aparece', async () => {
    const container = await renderPanel();
    await setValue(container.querySelector('#nuevo-perfil-nombre') as HTMLInputElement, 'Lengua de juguete');
    await click(buttonByText(container, 'Crear perfil en blanco')!);

    await setValue(container.querySelector('[aria-label="Nombre del enchufe nuevo"]') as HTMLInputElement, 'EN');
    await setValue(container.querySelector('[aria-label="Glosa del enchufe nuevo"]') as HTMLInputElement, 'en, sobre');
    await setValue(container.querySelector('[aria-label="Sufijo del enchufe nuevo"]') as HTMLInputElement, '-ta');
    await click(buttonByText(container, 'Agregar enchufe')!);

    expect(current.clauseProfiles![0].enchufes['EN']).toEqual({
      nombre: 'EN',
      glosa: 'en, sobre',
      rolBase: 'circunstancia',
      marcado: 'caso',
      sufijo: '-ta',
    });
    expect(container.querySelector('[aria-label="Nombre de EN"]')).not.toBeNull();

    // Duplicado: error visible y el inventario no cambia.
    await setValue(container.querySelector('[aria-label="Nombre del enchufe nuevo"]') as HTMLInputElement, 'EN');
    await click(buttonByText(container, 'Agregar enchufe')!);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Ya existe un enchufe llamado «EN»');
    expect(Object.keys(current.clauseProfiles![0].enchufes)).toEqual(['EN']);
  });

  it('borrar el perfil exige confirmación: cancelar no muta y confirmar borra', async () => {
    const container = await renderPanel();
    await setValue(container.querySelector('#nuevo-perfil-nombre') as HTMLInputElement, 'Lengua de juguete');
    await click(buttonByText(container, 'Crear perfil en blanco')!);
    expect(current.clauseProfiles).toHaveLength(1);

    await click(buttonByText(container, 'Borrar perfil')!);
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain('Lengua de juguete');

    await click(buttonByText(dialog as HTMLElement, 'Cancelar')!);
    expect(current.clauseProfiles).toHaveLength(1);
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await click(buttonByText(container, 'Borrar perfil')!);
    const dialog2 = container.querySelector('[role="dialog"]') as HTMLElement;
    await click(buttonByText(dialog2, 'Borrar perfil')!);
    expect(current.clauseProfiles).toEqual([]);
    expect(container.textContent).toContain('aún no tiene perfiles de cláusulas');
  });
});
