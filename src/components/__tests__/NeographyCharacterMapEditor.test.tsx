// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Glyph, NeographyProfile, GenerativeProfile } from '../../types';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn() }));
vi.mock('@tauri-apps/plugin-fs', () => ({ writeFile: vi.fn() }));
vi.mock('../../services/fontBuilderService', () => ({
    buildTtfFont: vi.fn(() => new Uint8Array([1, 2, 3])),
}));

import NeographyCharacterMapEditor from '../neography/NeographyCharacterMapEditor';
import NeographyView from '../neography/NeographyView';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const glyph = (id: string, name: string, unicode: string): Glyph => ({
    id,
    name,
    unicode,
    svgPathMain: 'M0 0',
    viewBox: { width: 250, height: 250 },
    width: 250,
});

const makeProfile = (): NeographyProfile => ({
    glyphs: [glyph('g-a', 'alfa', 'E001'), glyph('g-b', 'beta', 'E002'), glyph('g-c', 'gamma', 'E003')],
    characterMap: { a: 'g-a', b: 'g-b' },
    ligatures: {},
});

const makeGenerativeProfile = (): GenerativeProfile => ({
    consonants: ['k', 't'],
    vowels: ['a', 'i'],
    syllableStructures: ['CV'],
    consonantClusters: [],
    vowelClusters: [],
    sampleText: 'ka',
    grammarNotes: '',
    derivationalAffixes: [],
});

let container: HTMLDivElement;
let root: Root;
const onUpdateProfile = vi.fn();
const onSave = vi.fn();

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onUpdateProfile.mockClear();
    onSave.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const renderEditor = async (): Promise<void> => {
    await act(async () => {
        root.render(<NeographyCharacterMapEditor profile={makeProfile()} onUpdateProfile={onUpdateProfile} />);
        await flush();
    });
};

const click = async (element: Element): Promise<void> => {
    await act(async () => {
        element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
        await flush();
    });
};

const setValue = async (element: HTMLInputElement | HTMLSelectElement, value: string): Promise<void> => {
    const proto = element instanceof HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    await act(async () => {
        setter?.call(element, value);
        element.dispatchEvent(new window.Event('input', { bubbles: true }));
        element.dispatchEvent(new window.Event('change', { bubbles: true }));
        await flush();
    });
};

const charInput = (): HTMLInputElement => {
    const input = container.querySelector<HTMLInputElement>('#char-map-input');
    if (!input) throw new Error('No se encontró el campo de carácter');
    return input;
};

const glyphSelect = (): HTMLSelectElement => {
    const select = container.querySelector<HTMLSelectElement>('#char-map-glyph');
    if (!select) throw new Error('No se encontró el selector de glifo');
    return select;
};

const buttonByText = (text: string): HTMLButtonElement => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (candidate) => candidate.textContent?.trim() === text,
    );
    if (!button) throw new Error(`No se encontró el botón "${text}"`);
    return button;
};

const dialog = (): HTMLElement | null => container.querySelector<HTMLElement>('[role="dialog"]');

const dialogButton = (label: string): HTMLButtonElement => {
    const modal = dialog();
    if (!modal) throw new Error('No hay diálogo abierto');
    const button = Array.from(modal.querySelectorAll<HTMLButtonElement>('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );
    if (!button) throw new Error(`No se encontró el botón "${label}" en el diálogo`);
    return button;
};

describe('NeographyCharacterMapEditor', () => {
    it('lista las asignaciones activas y los glifos sin asignar', async () => {
        await renderEditor();

        expect(container.textContent).toContain('Asignaciones Activas (2)');
        expect(container.textContent).toContain('alfa');
        expect(container.textContent).toContain('beta');
        expect(container.textContent).toContain('Glifos sin asignar (1)');
        expect(container.textContent).toContain('gamma');
    });

    it('asigna un carácter libre a un glifo', async () => {
        await renderEditor();

        await setValue(charInput(), 'c');
        await setValue(glyphSelect(), 'g-c');
        await click(buttonByText('Asignar Carácter'));

        expect(onUpdateProfile).toHaveBeenCalledWith({
            characterMap: { a: 'g-a', b: 'g-b', c: 'g-c' },
        });
    });

    it('avisa y mueve el carácter cuando ya apuntaba a otro glifo', async () => {
        await renderEditor();

        await setValue(charInput(), 'a');
        await setValue(glyphSelect(), 'g-b');

        expect(container.textContent).toContain('se moverá al glifo elegido');

        await click(buttonByText('Asignar Carácter'));

        expect(onUpdateProfile).toHaveBeenCalledWith({
            characterMap: { a: 'g-b', b: 'g-b' },
        });
    });

    it('bloquea claves con espacios y lo explica', async () => {
        await renderEditor();

        await setValue(charInput(), 'a b');

        expect(container.textContent).toContain('no puede contener espacios');
        expect(buttonByText('Asignar Carácter').disabled).toBe(true);
        expect(onUpdateProfile).not.toHaveBeenCalled();
    });

    it('quitar una asignación pide confirmación y Cancelar no muta', async () => {
        await renderEditor();

        const removeButton = container.querySelector<HTMLButtonElement>('button[aria-label="Quitar asignación de a"]');
        if (!removeButton) throw new Error('No se encontró el botón de quitar asignación');
        await click(removeButton);

        const modal = dialog();
        expect(modal).not.toBeNull();
        expect(modal?.textContent).toContain('El glifo no se borra');

        await click(dialogButton('Cancelar'));

        expect(dialog()).toBeNull();
        expect(onUpdateProfile).not.toHaveBeenCalled();
    });

    it('confirmar quita solo esa asignación', async () => {
        await renderEditor();

        const removeButton = container.querySelector<HTMLButtonElement>('button[aria-label="Quitar asignación de a"]');
        if (!removeButton) throw new Error('No se encontró el botón de quitar asignación');
        await click(removeButton);
        await click(dialogButton('Quitar asignación'));

        expect(dialog()).toBeNull();
        expect(onUpdateProfile).toHaveBeenCalledWith({ characterMap: { b: 'g-b' } });
    });
});

describe('NeographyView modo Caracteres', () => {
    it('el botón Caracteres abre el editor de asignaciones', async () => {
        await act(async () => {
            root.render(
                <NeographyView
                    profile={makeProfile()}
                    generativeProfile={makeGenerativeProfile()}
                    onSave={onSave}
                />,
            );
            await flush();
        });

        await click(buttonByText('keyboard Caracteres'));

        expect(container.textContent).toContain('Asignación de Caracteres');
        expect(container.textContent).toContain('Asignaciones Activas (2)');
    });
});
