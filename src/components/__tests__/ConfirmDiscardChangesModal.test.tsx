// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act, type ComponentProps } from 'react';
import ConfirmDiscardChangesModal from '../ConfirmDiscardChangesModal';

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

const renderModal = (overrides: Partial<React.ComponentProps<typeof ConfirmDiscardChangesModal>> = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const props = {
    open: true,
    currentLexiconName: 'Primero',
    pendingLexiconName: 'Segundo',
    onConfirm,
    onCancel,
    ...overrides,
  };
  act(() => {
    root.render(<ConfirmDiscardChangesModal {...props} />);
  });
  return { onConfirm, onCancel };
};

const buttonByText = (text: string): HTMLButtonElement => {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!button) throw new Error(`No se encontró el botón "${text}"`);
  return button as HTMLButtonElement;
};

const click = async (button: HTMLButtonElement): Promise<void> => {
  await act(async () => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
};

describe('ConfirmDiscardChangesModal', () => {
  it('muestra el léxico actual y el destino antes de descartar', async () => {
    renderModal();

    expect(document.body.textContent).toContain('Perder cambios sin guardar');
    expect(document.body.textContent).toContain('Primero');
    expect(document.body.textContent).toContain('Segundo');
    expect(document.body.textContent).toContain('se perderán');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('cancelar no descarta los cambios', async () => {
    const { onConfirm, onCancel } = renderModal();

    await click(buttonByText('Cancelar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sólo cambia de léxico al confirmar', async () => {
    const { onConfirm, onCancel } = renderModal();

    await click(buttonByText('Cambiar igualmente'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Escape cancela y no descarta', async () => {
    const { onConfirm, onCancel } = renderModal();

    await act(async () => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await flush();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cerrado no renderiza el diálogo', async () => {
    renderModal({ open: false });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.textContent).not.toContain('Perder cambios sin guardar');
  });
});