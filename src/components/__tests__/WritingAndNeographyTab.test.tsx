// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import WritingAndNeographyTab from '../WritingAndNeographyTab';
import type { CorpusEntry, GenerativeProfile, NeographyProfile } from '../../types';

/**
 * Tests del borrado de notas del módulo Escritura (subpestaña Corpus).
 *
 * Regresión de seguridad: antes de este commit el botón papelera llamaba a
 * `window.confirm`, que en el webview de Tauri no es un diálogo fiable (no
 * bloquea ni devuelve resultado) y por tanto no podía cancelarse de verdad.
 * Ahora se pide una confirmación explícita que nombra la nota y sólo
 * «Borrar nota» muta el corpus; Cancelar, Escape y el cierre no mutan.
 *
 * Sin @testing-library: el proyecto no la depende y usa el harness de
 * react-dom/client + act de los demás tests de componentes.
 */

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const note = (id: string, title: string): CorpusEntry => ({
    id,
    title,
    meaning: '',
    transcription: '',
    createdAt: '2026-12-25T00:00:00.000Z',
    updatedAt: '2026-12-25T00:00:00.000Z',
});

const neographyProfile: NeographyProfile = { glyphs: [], characterMap: {}, ligatures: {} };

const generativeProfile: GenerativeProfile = {
    consonants: [],
    vowels: [],
    syllableStructures: [],
    consonantClusters: [],
    vowelClusters: [],
    sampleText: '',
    grammarNotes: '',
    derivationalAffixes: [],
};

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

function renderTab(corpus: CorpusEntry[]) {
    const onUpdateCorpus = vi.fn();
    act(() => {
        root.render(
            <WritingAndNeographyTab
                corpus={corpus}
                onUpdateCorpus={onUpdateCorpus}
                neographyProfile={neographyProfile}
                generativeProfile={generativeProfile}
                onUpdateNeographyProfile={vi.fn()}
                onStartTour={vi.fn()}
            />,
        );
    });
    return { onUpdateCorpus };
}

/** Elemento de texto exacto (el div del título de la nota). */
function titleElement(title: string): HTMLElement | undefined {
    return Array.from(container.querySelectorAll<HTMLDivElement>('div')).find(
        (el) => el.children.length === 0 && el.textContent === title,
    );
}

/** Fila de la nota (contenedor con el botón papelera) y su único botón. */
function trashButtonFor(title: string): HTMLButtonElement {
    const titleEl = titleElement(title);
    if (!titleEl) throw new Error(`No se encontró el título "${title}"`);
    const row = titleEl.parentElement?.parentElement as HTMLElement | null;
    if (!row) throw new Error(`No se encontró la fila de la nota "${title}"`);
    const buttons = Array.from(row.querySelectorAll<HTMLButtonElement>('button'));
    if (buttons.length !== 1) throw new Error(`Se esperaban 1 botón en la fila de "${title}" y había ${buttons.length}`);
    return buttons[0];
}

function click(element: HTMLElement) {
    act(() => {
        element.click();
    });
}

const dialog = () => container.querySelector<HTMLElement>('[role="dialog"]');

const dialogButton = (label: string): HTMLButtonElement => {
    const d = dialog();
    if (!d) throw new Error('No hay un modal de confirmación abierto');
    const button = Array.from(d.querySelectorAll<HTMLButtonElement>('button')).find(
        (el) => el.textContent === label,
    );
    if (!button) throw new Error(`No hay botón "${label}" en el modal`);
    return button;
};

describe('WritingAndNeographyTab — borrado de nota', () => {
    it('abre el modal nombrando la nota y Cancelar no muta el corpus', () => {
        const { onUpdateCorpus } = renderTab([note('1', 'Nota A'), note('2', 'Nota B')]);
        expect(dialog()).toBeNull();

        click(trashButtonFor('Nota A'));

        expect(dialog()).not.toBeNull();
        expect(dialog()?.textContent).toContain('Se borrará la nota "Nota A"');
        expect(dialog()?.textContent).toContain('no se puede deshacer');

        click(dialogButton('Cancelar'));

        expect(dialog()).toBeNull();
        expect(onUpdateCorpus).not.toHaveBeenCalled();
    });

    it('Escape cancela sin mutar el corpus', () => {
        const { onUpdateCorpus } = renderTab([note('1', 'Nota A')]);

        click(trashButtonFor('Nota A'));
        expect(dialog()).not.toBeNull();

        act(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        });

        expect(dialog()).toBeNull();
        expect(onUpdateCorpus).not.toHaveBeenCalled();
    });

    it('Confirmar borra sólo esa nota y cierra el modal', () => {
        const { onUpdateCorpus } = renderTab([note('1', 'Nota A'), note('2', 'Nota B')]);

        click(trashButtonFor('Nota A'));
        click(dialogButton('Borrar nota'));

        expect(onUpdateCorpus).toHaveBeenCalledTimes(1);
        expect(onUpdateCorpus).toHaveBeenCalledWith([note('2', 'Nota B')]);
        expect(dialog()).toBeNull();
    });

    it('no usa window.confirm para pedir la confirmación', () => {
        const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
        try {
            const { onUpdateCorpus } = renderTab([note('1', 'Nota A')]);

            click(trashButtonFor('Nota A'));

            expect(confirmSpy).not.toHaveBeenCalled();
            expect(dialog()).not.toBeNull();
            expect(onUpdateCorpus).not.toHaveBeenCalled();
        } finally {
            confirmSpy.mockRestore();
        }
    });
});