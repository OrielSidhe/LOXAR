// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ConfirmDeleteModal from '../ConfirmDeleteModal';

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

const renderModal = async (props: Partial<ComponentProps<typeof ConfirmDeleteModal>> = {}) => {
    await act(async () => {
        root.render(
            <ConfirmDeleteModal
                open
                title="Eliminar columna"
                description="Se eliminará la columna «Plural»."
                onConfirm={vi.fn()}
                onCancel={vi.fn()}
                {...props}
            />,
        );
        await flush();
    });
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

const pressEscape = async (): Promise<void> => {
    await act(async () => {
        window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();
    });
};

describe('ConfirmDeleteModal', () => {
    it('nombra el elemento y confirma sólo con la acción explícita', async () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();
        await renderModal({ onConfirm, onCancel, items: ['kala', 'luma'] });

        expect(document.body.textContent).toContain('Eliminar columna');
        expect(document.body.textContent).toContain('• kala');
        expect(document.body.textContent).toContain('• luma');

        await click(buttonByText('Cancelar'));
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('Escape cancela sin mutar', async () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();
        await renderModal({ onConfirm, onCancel });

        await pressEscape();
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('elimina sólo al confirmar', async () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();
        await renderModal({ onConfirm, onCancel });

        await click(buttonByText('Eliminar'));
        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onCancel).not.toHaveBeenCalled();
    });

    it('resume la lista cuando hay más de ocho elementos', async () => {
        const items = Array.from({ length: 12 }, (_, i) => `w${i}`);
        await renderModal({ items });

        expect(document.body.textContent).toContain('• w7');
        expect(document.body.textContent).toContain('y 4 más.');
        expect(document.body.textContent).not.toContain('• w8');
    });

    it('no renderiza nada cuando está cerrado', async () => {
        await renderModal({ open: false });
        expect(document.body.textContent).not.toContain('Eliminar columna');
    });
});