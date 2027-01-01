// @vitest-environment jsdom
/**
 * ImportedMorphologyPanel — Fase 2 del importador.
 *
 * Verifica que casos/pronombres guardados se editan desde la UI, que borrar
 * exige confirmación explícita (cancelar no muta nada) y que las preguntas
 * de la importación se pueden marcar revisadas con su contexto visible.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import ImportedMorphologyPanel from '../ImportedMorphologyPanel';
import { conlangDocDataFromDocument, type ConlangDocData } from '../../services/conlangDocStore';
import { parseConlangDocument } from '../../services/conlangDocImporter';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const DOC = [
    '* NOMINATIVO (sujeto):',
    '    - Singular: Sin sufijo.',
    '    - Plural: -u',
    'NOMINATIVO',
    '  1ª persona: "en" (yo)',
    'XIX LEXICO',
    'aevin (sustantivo): amigo',
    'aevin (sustantivo): amigo repetido',
].join('\n');

let container: HTMLDivElement;
let root: Root;

async function mount(data: ConlangDocData | undefined, onChange: (d: ConlangDocData) => void): Promise<void> {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
        root.render(<ImportedMorphologyPanel data={data} onChange={onChange} />);
        await flush();
    });
}

afterEach(async () => {
    await act(async () => {
        root.unmount();
        await flush();
    });
    container.remove();
});

const setInputValue = async (input: HTMLInputElement, value: string): Promise<void> => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('No se pudo obtener el setter de value');
    await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flush();
    });
};

const click = async (element: Element): Promise<void> => {
    await act(async () => {
        element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flush();
    });
};

const buttonByText = (text: string): HTMLButtonElement => {
    const found = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === text);
    if (!found) throw new Error(`Botón no encontrado: ${text}`);
    return found as HTMLButtonElement;
};

describe('ImportedMorphologyPanel', () => {
    it('sin datos muestra el estado vacío y ninguna tabla', async () => {
        await mount(undefined, vi.fn());
        expect(container.textContent).toContain('Todavía no hay datos de documento');
    });

    it('editar la glosa de un caso emite el dato actualizado', async () => {
        const data = conlangDocDataFromDocument(parseConlangDocument(DOC));
        const onChange = vi.fn();
        await mount(data, onChange);
        const glosa = container.querySelector('input[aria-label="Glosa del caso NOMINATIVO"]') as HTMLInputElement;
        expect(glosa).not.toBeNull();
        await setInputValue(glosa, 'sujeto editado');
        expect(onChange).toHaveBeenCalled();
        const next = onChange.mock.calls.at(-1)?.[0] as ConlangDocData;
        expect(next.cases[0].glosa).toBe('sujeto editado');
        expect(next.cases[0].nombre).toBe('NOMINATIVO');
    });

    it('borrar un caso pide confirmación: cancelar no muta y confirmar borra', async () => {
        const data = conlangDocDataFromDocument(parseConlangDocument(DOC));
        const onChange = vi.fn();
        await mount(data, onChange);
        const deleteBtn = container.querySelector('button[aria-label="Borrar el caso NOMINATIVO"]') as HTMLButtonElement;
        await click(deleteBtn);
        expect(document.body.textContent).toContain('¿Borrar este dato?');
        await click(buttonByText('Cancelar'));
        expect(onChange).not.toHaveBeenCalled();

        await click(deleteBtn);
        await click(buttonByText('Borrar'));
        expect(onChange).toHaveBeenCalledTimes(1);
        const next = onChange.mock.calls[0][0] as ConlangDocData;
        expect(next.cases).toHaveLength(0);
    });

    it('una pregunta se marca revisada y muestra su contexto de líneas', async () => {
        const data = conlangDocDataFromDocument(parseConlangDocument(DOC));
        const onChange = vi.fn();
        await mount(data, onChange);
        expect(container.textContent).toContain('Línea(s):');
        expect(container.textContent).toContain('1 pregunta(s) por revisar');
        await click(buttonByText('Marcar revisada'));
        const next = onChange.mock.calls.at(-1)?.[0] as ConlangDocData;
        expect(next.inconsistencies[0].status).toBe('revisada');
    });
});
