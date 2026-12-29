// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Glyph, NeographyProfile } from '../../types';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

import NeographyEditor from '../neography/NeographyEditor';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const makeGlyph = (overrides: Partial<Glyph> = {}): Glyph => ({
    id: 'glyph-1',
    name: 'glifo-1',
    unicode: 'E001',
    svgPathMain: 'M0 0',
    svgPathUpper: 'M1 1',
    svgPathLower: 'M2 2',
    viewBox: { width: 250, height: 250 },
    width: 250,
    ...overrides,
});

const makeProfile = (glyph: Glyph): NeographyProfile => ({
    glyphs: [glyph],
    characterMap: { a: glyph.id },
    ligatures: {},
});

let container: HTMLDivElement;
let root: Root;
const onUpdateGlyph = vi.fn();
const onBack = vi.fn();

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onUpdateGlyph.mockClear();
    onBack.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const renderEditor = async (glyph: Glyph): Promise<void> => {
    await act(async () => {
        root.render(
            <NeographyEditor
                glyph={glyph}
                profile={makeProfile(glyph)}
                onUpdateGlyph={onUpdateGlyph}
                onBack={onBack}
            />,
        );
        await flush();
    });
};

const click = async (element: Element): Promise<void> => {
    await act(async () => {
        element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
        await flush();
    });
};

const dialog = (): HTMLElement | null => container.querySelector<HTMLElement>('[role="dialog"]');

const clearButton = (): HTMLButtonElement => {
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Borrar capa activa"]');
    if (!button) throw new Error('No se encontró el botón "Borrar capa activa"');
    return button;
};

const layerButton = (label: string): HTMLButtonElement => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );
    if (!button) throw new Error(`No se encontró el botón de capa "${label}"`);
    return button;
};

const dialogButton = (label: string): HTMLButtonElement => {
    const modal = dialog();
    if (!modal) throw new Error('No hay diálogo abierto');
    const button = Array.from(modal.querySelectorAll<HTMLButtonElement>('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );
    if (!button) throw new Error(`No se encontró el botón "${label}" en el diálogo`);
    return button;
};

describe('NeographyEditor limpieza de capa con confirmación explícita', () => {
    it('abre el modal con la capa activa y Cancelar no muta', async () => {
        await renderEditor(makeGlyph());

        await click(clearButton());

        const modal = dialog();
        expect(modal).not.toBeNull();
        expect(modal?.textContent).toContain('Principal');
        expect(modal?.textContent).toContain('glifo-1');
        expect(modal?.textContent).toContain('Deshacer');

        await click(dialogButton('Cancelar'));

        expect(dialog()).toBeNull();
        expect(onUpdateGlyph).not.toHaveBeenCalled();
    });

    it('confirmar limpia sólo la capa activa', async () => {
        await renderEditor(makeGlyph());

        await click(layerButton('Inferior'));
        await click(clearButton());

        expect(dialog()?.textContent).toContain('Inferior');

        await click(dialogButton('Limpiar capa'));

        expect(dialog()).toBeNull();
        expect(onUpdateGlyph).toHaveBeenCalledWith('glyph-1', { svgPathLower: '' });
    });

    it('no abre el modal cuando la capa activa está vacía', async () => {
        await renderEditor(makeGlyph({ svgPathMain: '', svgPathUpper: '', svgPathLower: '' }));

        await click(clearButton());

        expect(dialog()).toBeNull();
        expect(onUpdateGlyph).not.toHaveBeenCalled();
    });

    it('no usa window.confirm para pedir la confirmación', async () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);
        await renderEditor(makeGlyph());

        await click(clearButton());
        expect(confirmSpy).not.toHaveBeenCalled();
        await click(dialogButton('Cancelar'));

        await click(clearButton());
        await click(dialogButton('Limpiar capa'));

        expect(confirmSpy).not.toHaveBeenCalled();
        expect(onUpdateGlyph).toHaveBeenCalledWith('glyph-1', { svgPathMain: '' });
    });
});