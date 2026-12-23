// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act, type ComponentProps } from 'react';
import ConfirmActionModal from '../ConfirmActionModal';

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

const renderModal = (overrides: Partial<ComponentProps<typeof ConfirmActionModal>> = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const props = {
    open: true,
    title: 'Reiniciar la aplicación',
    description: <>Se borrarán <strong>todos los léxicos</strong> locales.</>,
    confirmLabel: 'Reiniciar y borrar todo',
    onConfirm,
    onCancel,
    ...overrides,
  };
  act(() => {
    root.render(<ConfirmActionModal {...props} />);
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

describe('ConfirmActionModal', () => {
  it('muestra el alcance y el efecto de la acción irreversible', () => {
    renderModal();

    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.textContent).toContain('Reiniciar la aplicación');
    expect(document.body.textContent).toContain('todos los léxicos');
    expect(document.body.textContent).toContain('Reiniciar y borrar todo');
  });

  it('cancelar no ejecuta la acción', async () => {
    const { onConfirm, onCancel } = renderModal();

    await click(buttonByText('Cancelar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sólo ejecuta la acción al confirmar', async () => {
    const { onConfirm, onCancel } = renderModal();

    await click(buttonByText('Reiniciar y borrar todo'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Escape cancela y no ejecuta la acción', async () => {
    const { onConfirm, onCancel } = renderModal();

    await act(async () => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await flush();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cerrado no renderiza el diálogo ni admite confirmación', () => {
    renderModal({ open: false });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.textContent).not.toContain('Reiniciar la aplicación');
  });
});