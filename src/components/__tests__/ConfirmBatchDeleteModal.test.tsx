// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ConfirmBatchDeleteModal from '../ConfirmBatchDeleteModal';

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

const click = async (button: HTMLButtonElement): Promise<void> => {
  await act(async () => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
};

describe('ConfirmBatchDeleteModal', () => {
  it('muestra el conteo y los nombres de las entradas', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(
        <ConfirmBatchDeleteModal open count={3} labels={['kala', 'mira', 'toka']} onConfirm={onConfirm} onCancel={onCancel} />
      );
      await flush();
    });

    expect(document.body.textContent).toContain('3 entradas');
    expect(document.body.textContent).toContain('• kala');
    expect(document.body.textContent).toContain('• mira');
    expect(document.body.textContent).toContain('• toka');
  });

  it('resume la lista cuando hay más de ocho entradas', async () => {
    const labels = Array.from({ length: 12 }, (_, i) => `w${i}`);

    await act(async () => {
      root.render(<ConfirmBatchDeleteModal open count={12} labels={labels} onConfirm={vi.fn()} onCancel={vi.fn()} />);
      await flush();
    });

    expect(document.body.textContent).toContain('• w7');
    expect(document.body.textContent).not.toContain('• w8');
    expect(document.body.textContent).toContain('y 4 más.');
  });

  it('cancelar no confirma y Escape cancela', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    await act(async () => {
      root.render(<ConfirmBatchDeleteModal open count={2} labels={['a', 'b']} onConfirm={onConfirm} onCancel={onCancel} />);
      await flush();
    });

    await click(buttonByText('Cancelar'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await flush();
    });
    expect(onCancel).toHaveBeenCalledTimes(2);

    await act(async () => {
      root.render(<ConfirmBatchDeleteModal open={false} count={2} labels={['a', 'b']} onConfirm={onConfirm} onCancel={onCancel} />);
      await flush();
    });
    expect(document.body.textContent).not.toContain('Eliminar entradas');
  });

  it('confirmar invoca onConfirm', async () => {
    const onConfirm = vi.fn();

    await act(async () => {
      root.render(<ConfirmBatchDeleteModal open count={1} labels={['solo']} onConfirm={onConfirm} onCancel={vi.fn()} />);
      await flush();
    });

    await click(buttonByText('Eliminar'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});