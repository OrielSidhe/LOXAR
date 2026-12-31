// @vitest-environment jsdom
/**
 * ClauseEditorPanel.test.tsx — Editor de cláusulas v1.
 *
 * Cubre el flujo mínimo completo por la UI real: elegir la acción desde el
 * léxico, enchufar piezas clicando los enchufes del perfil, ver la
 * realización en vivo del motor con su hueco honesto, y cerrarlo al
 * declarar la forma verbal. Sin léxico de proyecto, el panel arranca con
 * el léxico de ejemplo etiquetado como tal.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ClauseEditorPanel from '../ClauseEditorPanel';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
});

const renderPanel = async (): Promise<void> => {
  await act(async () => {
    root.render(<ClauseEditorPanel />);
    await flush();
  });
};

const setSelect = async (select: HTMLSelectElement, value: string): Promise<void> => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(select, value);
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    await flush();
  });
};

const setInput = async (input: HTMLInputElement, value: string): Promise<void> => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    await flush();
  });
};

const click = async (button: HTMLButtonElement): Promise<void> => {
  await act(async () => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
};

const allSelects = (): HTMLSelectElement[] => Array.from(document.querySelectorAll('select'));

/** Select de palabra de una pieza: su primera opción es «— Elige una palabra —». */
const lexSelects = (): HTMLSelectElement[] =>
  allSelects().filter((s) => s.options[0]?.textContent?.includes('Elige una palabra'));

describe('ClauseEditorPanel', () => {
  it('muestra el perfil de ejemplo con sus enchufes clicables', async () => {
    await renderPanel();
    expect(document.body.textContent).toContain('Editor de cláusulas');
    expect(document.body.textContent).toContain('Perfil: Ejemplo');
    const chip = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Acusativo'),
    );
    expect(chip).toBeTruthy();
  });

  it('arma la cláusula por selección y la realiza en vivo con hueco honesto', async () => {
    await renderPanel();

    // Acción: el select cuyo listado trae el verbo de ejemplo «mira».
    const accionSelect = allSelects().find((s) =>
      Array.from(s.options).some((o) => o.value === 'mira'),
    )!;
    await setSelect(accionSelect, 'mira');

    // Pieza inicial (Nominativo): palabra «sol».
    await setSelect(lexSelects()[0], 'sol');

    // Nueva pieza clicando el enchufe Acusativo; palabra «luna».
    const chip = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Acusativo'),
    )!;
    await click(chip as HTMLButtonElement);
    expect(lexSelects()).toHaveLength(2);
    await setSelect(lexSelects()[1], 'luna');

    // Realización del motor: nominativo cero + acusativo por regla, y el
    // hueco de la forma verbal declarado, sin inventar.
    expect(document.body.textContent).toContain('sol lunar.');
    expect(document.body.textContent).toContain('Huecos honestos');
    expect(document.body.textContent).toContain('forma verbal');

    // Al declarar la forma verbal, la oración se completa y el hueco cierra.
    const formaInput = document.querySelector('input[type="text"]') as HTMLInputElement;
    await setInput(formaInput, 'miró');
    expect(document.body.textContent).toContain('sol miró lunar.');
    expect(document.body.textContent).not.toContain('Huecos honestos');
  });
});
