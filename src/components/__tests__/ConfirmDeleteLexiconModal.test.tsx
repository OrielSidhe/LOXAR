// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ConfirmDeleteLexiconModal from '../ConfirmDeleteLexiconModal';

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

describe('ConfirmDeleteLexiconModal', () => {
  it('muestra el nombre del conlang y no borra al cancelar', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(<ConfirmDeleteLexiconModal open lexiconName="QUAVANOL" onConfirm={onConfirm} onCancel={onCancel} />);
      await flush();
    });

    expect(document.body.textContent).toContain('QUAVANOL');
    expect(document.body.textContent).toContain('no se puede deshacer');

    const cancel = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === 'Cancelar');
    if (!cancel) throw new Error('No se encontró Cancelar');
    await act(async () => {
      cancel.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      await flush();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('solo elimina al confirmar', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(<ConfirmDeleteLexiconModal open lexiconName="KWZVAZGOR" onConfirm={onConfirm} onCancel={onCancel} />);
      await flush();
    });

    const confirm = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === 'Eliminar');
    if (!confirm) throw new Error('No se encontró Eliminar');
    await act(async () => {
      confirm.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      await flush();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
});