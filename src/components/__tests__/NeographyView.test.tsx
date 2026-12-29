// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { NeographyProfile, GenerativeProfile } from '../../types';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';

vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn() }));
vi.mock('@tauri-apps/plugin-fs', () => ({ writeFile: vi.fn() }));
vi.mock('../../services/fontBuilderService', () => ({
    buildTtfFont: vi.fn(() => new Uint8Array([1, 2, 3])),
}));

import NeographyView from '../neography/NeographyView';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const makeProfile = (): NeographyProfile => ({
    glyphs: [
        {
            id: 'glyph_a',
            name: 'a',
            unicode: 'E001',
            svgPathMain: 'M0 0',
            viewBox: { width: 250, height: 250 },
            width: 250,
        },
        {
            id: 'glyph_b',
            name: 'b',
            unicode: 'E002',
            svgPathMain: 'M1 1',
            viewBox: { width: 250, height: 250 },
            width: 250,
        },
    ],
    characterMap: { a: 'glyph_a', b: 'glyph_b' },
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
const onSave = vi.fn();

beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onSave.mockClear();
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const renderView = async (profile: NeographyProfile): Promise<void> => {
    await act(async () => {
        root.render(
            <NeographyView
                profile={profile}
                generativeProfile={makeGenerativeProfile()}
                onSave={onSave}
            />,
        );
        await flush();
    });
};

const buttonByText = (text: string): HTMLButtonElement => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (candidate) => candidate.textContent?.includes(text),
    );
    if (!button) throw new Error(`No se encontró el botón que contiene "${text}"`);
    return button;
};

const trashButtons = (): HTMLButtonElement[] =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('button[title="Eliminar"]'));

const trashForGlyph = (name: string): HTMLButtonElement => {
    const button = trashButtons().find((candidate) => {
        const card = candidate.closest('div.group');
        return card?.textContent?.includes(name) ?? false;
    });
    if (!button) throw new Error(`No se encontró el botón de borrar para el glifo "${name}"`);
    return button;
};

const click = async (button: HTMLButtonElement): Promise<void> => {
    await act(async () => {
        button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
        await flush();
    });
};

const dialog = (): HTMLElement | null => container.querySelector<HTMLElement>('[role="dialog"]');

const glyphCount = (): number => trashButtons().length;

describe('NeographyView borrado de glifo', () => {
    it('abre el modal con el nombre del glifo y Cancelar no muta', async () => {
        await renderView(makeProfile());

        expect(glyphCount()).toBe(2);
        await click(trashForGlyph('a'));

        const modal = dialog();
        expect(modal).not.toBeNull();
        expect(modal?.textContent).toContain('Eliminar glifo');
        expect(modal?.textContent).toContain('eliminar el glifo "a"');

        await click(buttonByText('Cancelar'));

        expect(dialog()).toBeNull();
        expect(glyphCount()).toBe(2);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('Escape cancela sin mutar', async () => {
        await renderView(makeProfile());

        await click(trashForGlyph('b'));
        expect(dialog()).not.toBeNull();

        await act(async () => {
            window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flush();
        });

        expect(dialog()).toBeNull();
        expect(glyphCount()).toBe(2);
    });

    it('confirmar elimina el glifo y quita su asignación de carácter', async () => {
        await renderView(makeProfile());

        await click(trashForGlyph('a'));
        await click(buttonByText('Eliminar glifo'));

        expect(dialog()).toBeNull();
        expect(glyphCount()).toBe(1);

        await click(buttonByText('Guardar'));
        expect(onSave).toHaveBeenCalledTimes(1);

        const saved = onSave.mock.calls[0][0] as NeographyProfile;
        expect(saved.glyphs.map((glyph) => glyph.name)).toEqual(['b']);
        expect(saved.characterMap).toEqual({ b: 'glyph_b' });
    });

    it('no usa window.confirm para pedir la confirmación', async () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);
        await renderView(makeProfile());

        await click(trashForGlyph('b'));
        expect(confirmSpy).not.toHaveBeenCalled();
        await click(buttonByText('Cancelar'));

        await click(trashForGlyph('b'));
        await click(buttonByText('Eliminar glifo'));

        expect(confirmSpy).not.toHaveBeenCalled();
        expect(glyphCount()).toBe(1);
    });
});