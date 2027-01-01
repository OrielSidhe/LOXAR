// @vitest-environment jsdom
/**
 * ClauseEditorPanel.test.tsx — Editor de cláusulas v1.
 *
 * Cubre el flujo mínimo completo por la UI real: elegir la acción desde el
 * léxico, enchufar piezas clicando los enchufes del perfil, ver la
 * realización en vivo del motor con su hueco honesto, y cerrarlo al
 * declarar la forma verbal. Sin léxico de proyecto, el panel arranca con
 * el léxico de ejemplo etiquetado como tal. Además fija POR UI los dos
 * bloques de aviso de la realización: el ámbar de «Huecos honestos» y el
 * celeste de «Preguntas» cuando un perfil recortado deja una pieza con un
 * enchufe que ya no existe (gauntlet del PR #5).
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

const setTextarea = async (textarea: HTMLTextAreaElement, value: string): Promise<void> => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(textarea, value);
    textarea.dispatchEvent(new window.Event('input', { bubbles: true }));
    await flush();
  });
};

/** Bloque de aviso de la realización por su clase distintiva (ámbar/celeste). */
const bloquePorClase = (fragmentoClase: string): HTMLDivElement | null =>
  Array.from(document.querySelectorAll('div')).find((d) => d.className.includes(fragmentoClase)) ?? null;

/** Botón por su texto visible. */
const botonPorTexto = (texto: string): HTMLButtonElement =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes(texto))!;

const allSelects = (): HTMLSelectElement[] => Array.from(document.querySelectorAll('select'));

/** Select de palabra de una pieza: su primera opción es «— Elige una palabra —». */
const lexSelects = (): HTMLSelectElement[] =>
  allSelects().filter((s) => s.options[0]?.textContent?.includes('Elige una palabra'));

/** Arma la cláusula base por la UI: acción «mira», Nominativo «sol», Acusativo «luna». */
const armarClausula = async (): Promise<void> => {
  const accionSelect = allSelects().find((s) =>
    Array.from(s.options).some((o) => o.value === 'mira'),
  )!;
  await setSelect(accionSelect, 'mira');
  await setSelect(lexSelects()[0], 'sol');
  await click(botonPorTexto('Acusativo'));
  await setSelect(lexSelects()[1], 'luna');
};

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
    await armarClausula();
    expect(lexSelects()).toHaveLength(2);

    // Realización del motor: nominativo cero + acusativo por regla, y el
    // hueco de la forma verbal declarado, sin inventar.
    expect(document.body.textContent).toContain('sol lunar.');

    // El hueco queda fijado POR UI en su bloque ámbar, con título e ítem.
    const bloqueHuecos = bloquePorClase('bg-amber-500/10');
    expect(bloqueHuecos).not.toBeNull();
    expect(bloqueHuecos!.textContent).toContain('Huecos honestos (el motor no inventa):');
    expect(bloqueHuecos!.textContent).toContain('falta la forma verbal de «mira»');

    // Al declarar la forma verbal, la oración se completa y el bloque cierra.
    const formaInput = document.querySelector('input[type="text"]') as HTMLInputElement;
    await setInput(formaInput, 'miró');
    expect(document.body.textContent).toContain('sol miró lunar.');
    expect(bloquePorClase('bg-amber-500/10')).toBeNull();
    expect(document.body.textContent).not.toContain('Huecos honestos');
  });

  it('fija por UI el bloque de preguntas cuando un perfil recortado deja una pieza sin enchufe', async () => {
    await renderPanel();
    await armarClausula();

    // Con el perfil completo no hay preguntas: el bloque celeste no existe.
    expect(bloquePorClase('bg-sky-500/10')).toBeNull();
    expect(document.body.textContent).not.toContain('Preguntas para quien conoce la lengua');

    // Se carga por la UI un perfil recortado, solo con Nominativo: la pieza
    // de Acusativo se conserva y su enchufe deja de existir en el perfil.
    await click(botonPorTexto('Perfil en Markdown'));
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    await setTextarea(
      textarea,
      [
        '# Perfil: Recortada',
        'Orden: A V P C',
        '',
        '## Enchufes',
        '- Nominativo (sujeto) | rol: actor | marcado: cero',
        '',
      ].join('\n'),
    );
    await click(botonPorTexto('Cargar este perfil'));

    // La pregunta del motor queda fijada POR UI en su bloque celeste, con
    // el detalle tal cual lo devuelve el motor.
    const bloquePreguntas = bloquePorClase('bg-sky-500/10');
    expect(bloquePreguntas).not.toBeNull();
    expect(bloquePreguntas!.textContent).toContain('Preguntas para quien conoce la lengua:');
    expect(bloquePreguntas!.textContent).toContain(
      'el enchufe «Acusativo» no existe en el inventario de Recortada',
    );
  });
});
