// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import CollectionsPanel from '../CollectionsPanel';
import type { Collection } from '../../utils/collectionsManagerModel';
import type { InflectionProfile, LexiconEntry } from '../../types';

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

const entryA: LexiconEntry = {
    ID: '1',
    Raíz: 'kal',
    Léxema: ['kala'],
    Categoría: 'sustantivo',
    Significado: ['perro'],
    extraData: {},
};
const entryB: LexiconEntry = {
    ID: '2',
    Raíz: 'lum',
    Léxema: ['luma'],
    Categoría: 'sustantivo',
    Significado: ['gato'],
    extraData: {},
};

const collection: Collection = {
    id: 'c1',
    name: 'Pronombres',
    entryIds: ['1', '2'],
    columns: [
        { id: 'p1', name: 'Plural', categoryLink: 'plural' },
        { id: 'p2', name: 'Género', categoryLink: 'genero' },
    ],
    customCells: {
        '1': { plural: 'kalas', genero: 'm' },
        '2': { plural: 'lumas' },
    },
};

const renderPanel = async (overrides: Partial<ComponentProps<typeof CollectionsPanel>> = {}) => {
    const onDeleteColumn = vi.fn();
    await act(async () => {
        root.render(
            <CollectionsPanel
                activeCollection={collection}
                collections={[collection]}
                lexicon={[entryA, entryB]}
                inflection={{ paradigms: [] } as InflectionProfile}
                onAddEntry={vi.fn()}
                onDeleteEntry={vi.fn()}
                customCategories={[]}
                isSelectingMode={false}
                searchTerm=""
                searchResults={[]}
                isAddingColumn={false}
                newColumnName=""
                showDraftsReview={false}
                onStartTour={vi.fn()}
                onToggleEntryInCollection={vi.fn()}
                onUpdateCell={vi.fn()}
                onQuickAddDraft={vi.fn()}
                onRemoveDraft={vi.fn()}
                onFinishSelectionAttempt={vi.fn()}
                onConfirmDrafts={vi.fn()}
                onAddColumn={vi.fn()}
                onRenameColumn={vi.fn()}
                onDeleteColumn={onDeleteColumn}
                onSetIsSelectingMode={vi.fn()}
                onSetSearchTerm={vi.fn()}
                onSetIsAddingColumn={vi.fn()}
                onSetNewColumnName={vi.fn()}
                onSetShowDraftsReview={vi.fn()}
                {...overrides}
            />,
        );
        await flush();
    });
    return onDeleteColumn;
};

const columnDeleteButtons = (): HTMLButtonElement[] =>
    Array.from(document.querySelectorAll('button[title="Eliminar columna"]')) as HTMLButtonElement[];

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

describe('CollectionsPanel eliminación de columna', () => {
    it('pide confirmación nombrando la columna y las celdas afectadas', async () => {
        const onDeleteColumn = await renderPanel();

        await click(columnDeleteButtons()[0]);

        expect(document.body.textContent).toContain('Eliminar columna');
        expect(document.body.textContent).toContain('«Plural»');
        expect(document.body.textContent).toContain('2 celdas');
        expect(document.body.textContent).toContain('• kala');
        expect(document.body.textContent).toContain('• luma');
        expect(onDeleteColumn).not.toHaveBeenCalled();
    });

    it('cancelar no elimina la columna', async () => {
        const onDeleteColumn = await renderPanel();

        await click(columnDeleteButtons()[0]);
        await click(buttonByText('Cancelar'));

        expect(onDeleteColumn).not.toHaveBeenCalled();
        expect(document.body.textContent).not.toContain('«Plural»');
    });

    it('confirmar elimina la columna y pasa el id al manejador', async () => {
        const onDeleteColumn = await renderPanel();

        await click(columnDeleteButtons()[0]);
        await click(buttonByText('Eliminar'));

        expect(onDeleteColumn).toHaveBeenCalledTimes(1);
        expect(onDeleteColumn).toHaveBeenCalledWith('p1');
        expect(document.body.textContent).not.toContain('Eliminar columna');
    });

    it('elimina la segunda columna sin afectar la primera', async () => {
        const onDeleteColumn = await renderPanel();

        await click(columnDeleteButtons()[1]);
        await click(buttonByText('Eliminar'));

        expect(onDeleteColumn).toHaveBeenCalledWith('p2');
    });
});