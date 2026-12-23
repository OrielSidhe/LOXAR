// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import GuidedTour from '../GuidedTour';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

let container: HTMLDivElement;
let root: Root;

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
});

async function renderTour(steps: Array<{ selector: string; title: string; content: string }>) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  const onClose = vi.fn();
  await act(async () => {
    root.render(<GuidedTour steps={steps} onClose={onClose} />);
    await flush();
  });
  return onClose;
}

describe('GuidedTour — no congelar la interfaz', () => {
  it('no deja un overlay transparente que bloquea la UI cuando el selector no existe', async () => {
    const onClose = await renderTour([{ selector: '#no-existe', title: 'T', content: 'C' }]);
    await act(async () => {
      await wait(50);
      await flush();
    });

    expect(document.body.textContent).toContain('Paso no disponible');
    expect(document.body.textContent).not.toContain('Posicionando tour…');
    expect(document.querySelector('.bg-transparent')).toBeNull();

    const close = document.querySelector('button[aria-label="Cerrar tour"]');
    if (!close) throw new Error('No se encontró el botón de cierre');
    await act(async () => {
      close.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      await flush();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('muestra el tooltip cuando el selector existe', async () => {
    const targetEl = document.createElement('div');
    targetEl.id = 'target';
    targetEl.style.cssText = 'width:120px;height:60px;position:absolute;top:100px;left:100px';
    // jsdom devuelve rect 0; mock para simular elemento visible
    targetEl.getBoundingClientRect = vi.fn(() => ({
      top: 100,
      left: 100,
      bottom: 160,
      right: 220,
      width: 120,
      height: 60,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    }));
    document.body.appendChild(targetEl);
    await renderTour([{ selector: '#target', title: 'Paso central', content: 'Contenido' }]);
    await act(async () => {
      await wait(300);
      await flush();
    });

    expect(document.body.textContent).toContain('Paso central');
    expect(document.body.textContent).toContain('Contenido');
  });
});