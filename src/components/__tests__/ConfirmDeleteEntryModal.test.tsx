// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ConfirmDeleteEntryModal from '../ConfirmDeleteEntryModal';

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

const buttonByText = (text: string): HTMLButtonElement => {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === text
  );
  if (!button) throw new Error(`No se encontró el botón "${text}"`);
  return button as HTMLButtonElement;
};

describe('ConfirmDeleteEntryModal', () => {
  it('muestra el lexema y no elimina al cancelar', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmDeleteEntryModal open entryLabel="fire" onConfirm={onConfirm} onCancel={onCancel} />
      );
      await flush();
    });

    expect(document.body.textContent).toContain('fire');
    expect(document.body.textContent).toContain('no se puede deshacer');

    await act(async () => {
      buttonByText('Cancelar').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      await flush();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sólo elimina al confirmar', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmDeleteEntryModal open entryLabel="fuar" onConfirm={onConfirm} onCancel={onCancel} />
      );
      await flush();
    });

    await act(async () => {
      buttonByText('Eliminar').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      await flush();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Escape cancela sin eliminar', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmDeleteEntryModal open entryLabel="fire" onConfirm={onConfirm} onCancel={onCancel} />
      );
      await flush();
    });

    await act(async () => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await flush();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('no renderiza el diálogo cuando no está abierto', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmDeleteEntryModal open={false} entryLabel="fire" onConfirm={onConfirm} onCancel={onCancel} />
      );
      await flush();
    });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});