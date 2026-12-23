// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import CollectionsSidebar from '../CollectionsSidebar';
import type { Collection } from '../../utils/collectionsManagerModel';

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

const collection: Collection = {
    id: 'c1',
    name: 'Pronombres',
    entryIds: ['1', '2'],
    drafts: ['kala'],
    columns: [{ id: 'p1', name: '1ra Sing', categoryLink: 'pronombre' }],
};

const renderSidebar = async (overrides: Partial<ComponentProps<typeof CollectionsSidebar>> = {}) => {
    const onConfirmDeleteCollection = vi.fn();
    await act(async () => {
        root.render(
            <CollectionsSidebar
                collections={[collection]}
                activeCollectionId="c1"
                isCreating={false}
                newCollectionName=""
                onCreateCollection={vi.fn()}
                onCreateTemplate={vi.fn()}
                onImportCollection={vi.fn()}
                onImportCollectionExcel={vi.fn()}
                onExportCollection={vi.fn()}
                onExportCollectionExcel={vi.fn()}
                onConfirmDeleteCollection={onConfirmDeleteCollection}
                onSelectCollection={vi.fn()}
                onSetIsSelectingMode={vi.fn()}
                onSetIsCreating={vi.fn()}
                onSetNewCollectionName={vi.fn()}
                {...overrides}
            />,
        );
        await flush();
    });
    return onConfirmDeleteCollection;
};

const buttonByTitle = (title: string): HTMLButtonElement => {
    const button = document.querySelector(`button[title="${title}"]`) as HTMLButtonElement | null;
    if (!button) throw new Error(`No se encontró el botón "${title}"`);
    return button;
};

const click = async (button: HTMLButtonElement): Promise<void> => {
    await act(async () => {
        button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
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

describe('CollectionsSidebar eliminación de colección', () => {
    it('pide confirmación con el nombre y el tamaño de la colección', async () => {
        const onConfirmDeleteCollection = await renderSidebar();

        await click(buttonByTitle('Eliminar'));

        expect(document.body.textContent).toContain('Eliminar colección');
        expect(document.body.textContent).toContain('«Pronombres»');
        expect(document.body.textContent).toContain('2 palabras');
        expect(document.body.textContent).toContain('1 borrador');
        expect(onConfirmDeleteCollection).not.toHaveBeenCalled();
    });

    it('cancelar no borra', async () => {
        const onConfirmDeleteCollection = await renderSidebar();

        await click(buttonByTitle('Eliminar'));
        await click(buttonByText('Cancelar'));

        expect(onConfirmDeleteCollection).not.toHaveBeenCalled();
        expect(document.body.textContent).not.toContain('Eliminar colección');
    });

    it('confirmar borra exactamente esa colección', async () => {
        const onConfirmDeleteCollection = await renderSidebar();

        await click(buttonByTitle('Eliminar'));
        await click(buttonByText('Eliminar'));

        expect(onConfirmDeleteCollection).toHaveBeenCalledTimes(1);
        expect(onConfirmDeleteCollection).toHaveBeenCalledWith('c1');
        expect(document.body.textContent).not.toContain('Eliminar colección');
    });
});