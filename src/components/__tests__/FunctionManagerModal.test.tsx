// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { LexiconEntry } from '../../types';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

import FunctionManagerModal from '../FunctionManagerModal';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const entries: LexiconEntry[] = [
    { Categoría: 'Sustantivo' } as unknown as LexiconEntry,
    { Categoría: 'Verbo' } as unknown as LexiconEntry,
    { Categoría: 'Adjetivo' } as unknown as LexiconEntry,
];

let container: HTMLDivElement;
let root: Root;
const onManage = vi.fn();
const onAdd = vi.fn();
const onClose = vi.fn();

const render = async (): Promise<void> => {
    await act(async () => {
        root.render(
            <FunctionManagerModal
                lexicon={entries}
                customFunctions={[]}
                onManage={onManage}
                onAdd={onAdd}
                onClose={onClose}
            />,
        );
        await flush();
    });
};

const buttonByLabel = (label: string): HTMLButtonElement => {
    const button = Array.from(container.querySelectorAll('button')).find(
        (candidate) => candidate.getAttribute('aria-label') === label,
    );
    if (!button) throw new Error(`No se encontró botón con aria-label "${label}"`);
    return button as HTMLButtonElement;
};

const buttonByText = (text: string): HTMLButtonElement => {
    const button = Array.from(container.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === text,
    );
    if (!button) throw new Error(`No se encontró botón con texto "${text}"`);
    return button as HTMLButtonElement;
};

const clickButton = async (label: string): Promise<void> => {
    await act(async () => {
        buttonByLabel(label).click();
        await flush();
    });
};

const clickButtonByText = async (text: string): Promise<void> => {
    await act(async () => {
        buttonByText(text).click();
        await flush();
    });
};

const confirmDialog = (): HTMLElement => {
    const dialog = container.querySelector('#confirm-delete-title')?.closest('[role="dialog"]');
    if (!dialog) throw new Error('No aparece el modal de confirmación');
    return dialog as HTMLElement;
};

const confirmDialogButton = (text: string): HTMLButtonElement => {
    const button = Array.from(confirmDialog().querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === text,
    );
    if (!button) throw new Error(`No se encontró botón "${text}" en el modal de confirmación`);
    return button as HTMLButtonElement;
};

const clickConfirmDialogButton = async (text: string): Promise<void> => {
    await act(async () => {
        confirmDialogButton(text).click();
        await flush();
    });
};

const setInputValue = async (input: HTMLInputElement, value: string): Promise<void> => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('No se pudo obtener el setter de value');
    await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flush();
    });
};

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onManage.mockClear();
    onAdd.mockClear();
    onClose.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('FunctionManagerModal — confirmación explícita (antes window.confirm)', () => {
    it('borra una función sólo tras confirmar y no usa window.confirm', async () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
        await render();

        await clickButton('Eliminar Sustantivo');
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(confirmDialog()).toBeTruthy();
        expect(confirmDialog().textContent).toContain('Sustantivo');

        await clickConfirmDialogButton('Cancelar');
        expect(onManage).not.toHaveBeenCalled();
        expect(container.querySelector('#confirm-delete-title')).toBeNull();

        await clickButton('Eliminar Sustantivo');
        await clickConfirmDialogButton('Eliminar función');
        expect(onManage).toHaveBeenCalledTimes(1);
        expect(onManage).toHaveBeenCalledWith([{ type: 'delete', category: 'Sustantivo' }]);
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('fusiona dos funciones sólo tras confirmar y no usa window.confirm', async () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
        await render();

        const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
        expect(checkboxes.length).toBe(3);
        await act(async () => {
            checkboxes[0].click();
            checkboxes[2].click();
            await flush();
        });

        const target = container.querySelector<HTMLInputElement>('#mergeTarget');
        expect(target).not.toBeNull();
        await setInputValue(target as HTMLInputElement, 'Sustantivo');

        await clickButtonByText('Fusionar 2 Funciones');
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(confirmDialog()).toBeTruthy();
        expect(confirmDialog().textContent).toContain('2 funciones');
        expect(confirmDialog().textContent).toContain('Sustantivo');

        await clickConfirmDialogButton('Cancelar');
        expect(onManage).not.toHaveBeenCalled();

        await clickButtonByText('Fusionar 2 Funciones');
        await clickConfirmDialogButton('Fusionar');
        expect(onManage).toHaveBeenCalledTimes(1);
        expect(onManage).toHaveBeenCalledWith([
            { type: 'merge', from: ['Adjetivo', 'Verbo'], to: 'Sustantivo' },
        ]);
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('Escape cancela la confirmación de borrado sin mutar', async () => {
        await render();

        await clickButton('Eliminar Verbo');
        expect(confirmDialog()).toBeTruthy();

        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await flush();
        });

        expect(onManage).not.toHaveBeenCalled();
        expect(container.querySelector('#confirm-delete-title')).toBeNull();
    });
});