// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Glyph, NeographyProfile } from '../../types';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

import NeographyPreview from '../neography/NeographyPreview';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const makeGlyph = (): Glyph => ({
    id: 'glyph-1',
    name: 'glifo-1',
    unicode: 'E001',
    svgPathMain: 'M0 0',
    viewBox: { width: 250, height: 250 },
    width: 250,
});

const makeProfile = (previewFont?: string): NeographyProfile => ({
    glyphs: [makeGlyph()],
    characterMap: { a: 'glyph-1' },
    ligatures: {},
    ...(previewFont ? { previewFont } : {}),
});

let container: HTMLDivElement;
let root: Root;
const onUpdateProfile = vi.fn();

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onUpdateProfile.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const renderPreview = async (previewFont?: string): Promise<void> => {
    await act(async () => {
        root.render(<NeographyPreview profile={makeProfile(previewFont)} onUpdateProfile={onUpdateProfile} />);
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

const removeFontButton = (): HTMLButtonElement => {
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Eliminar fuente de previa"]');
    if (!button) throw new Error('No se encontró el botón "Eliminar fuente de previa"');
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

describe('NeographyPreview eliminación de fuente con confirmación explícita', () => {
    it('abre el modal con la fuente y Cancelar no muta', async () => {
        await renderPreview('data:font/ttf;base64,ZHVtbXk=');

        await click(removeFontButton());

        const modal = dialog();
        expect(modal).not.toBeNull();
        expect(modal?.textContent).toContain('fuente de previa');
        expect(modal?.textContent).toContain('.ttf');

        await click(dialogButton('Cancelar'));

        expect(dialog()).toBeNull();
        expect(onUpdateProfile).not.toHaveBeenCalled();
    });

    it('confirmar elimina la fuente de previa', async () => {
        await renderPreview('data:font/ttf;base64,ZHVtbXk=');

        await click(removeFontButton());
        await click(dialogButton('Eliminar fuente'));

        expect(dialog()).toBeNull();
        expect(onUpdateProfile).toHaveBeenCalledWith({ previewFont: undefined });
    });

    it('no usa window.confirm para pedir la confirmación', async () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);
        await renderPreview('data:font/ttf;base64,ZHVtbXk=');

        await click(removeFontButton());
        expect(confirmSpy).not.toHaveBeenCalled();
        await click(dialogButton('Cancelar'));

        await click(removeFontButton());
        await click(dialogButton('Eliminar fuente'));

        expect(confirmSpy).not.toHaveBeenCalled();
        expect(onUpdateProfile).toHaveBeenCalledWith({ previewFont: undefined });
    });
});