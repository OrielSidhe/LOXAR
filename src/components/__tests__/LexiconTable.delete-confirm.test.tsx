// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import LexiconTable from '../LexiconTable';
import type { LexiconEntry } from '../../types';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const entry: LexiconEntry = {
  ID: 'e1',
  Raíz: 'fire',
  Léxema: ['fire', 'fuar'],
  Categoría: 'SUSTANTIVO',
  Significado: ['el fuego'],
  extraData: {},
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

const renderTable = (onDeleteWord: (id: string) => void) => {
  const showNotification = vi.fn();
  const onEditWord = vi.fn();
  const onSearchTermChange = vi.fn();
  const onCategoryFilterChange = vi.fn();
  const onViewFilterChange = vi.fn();
  const onShowAffixFormattingChange = vi.fn();
  const onToggleSelection = vi.fn();
  const onToggleSelectAll = vi.fn();
  const onGenerateInflections = vi.fn();

  const utils = {
    onDeleteWord,
    showNotification,
    onEditWord,
    onSearchTermChange,
    onCategoryFilterChange,
    onViewFilterChange,
    onShowAffixFormattingChange,
    onToggleSelection,
    onToggleSelectAll,
    onGenerateInflections,
  };

  const render = async () => {
    await act(async () => {
      root.render(
        <LexiconTable
          active
          data={[entry]}
          lexiconName="QUAVANOL"
          conlangName="QUAVANOL"
          mainLanguage="Español"
          onEditWord={onEditWord}
          onDeleteWord={onDeleteWord}
          showNotification={showNotification}
          searchTerm=""
          onSearchTermChange={onSearchTermChange}
          categoryFilter="all"
          onCategoryFilterChange={onCategoryFilterChange}
          viewFilter="all"
          onViewFilterChange={onViewFilterChange}
          showAffixFormatting
          onShowAffixFormattingChange={onShowAffixFormattingChange}
          selectedIds={new Set()}
          onToggleSelection={onToggleSelection}
          onToggleSelectAll={onToggleSelectAll}
          onGenerateInflections={onGenerateInflections}
        />
      );
      await flush();
    });
  };

  return { utils, render };
};

const clickButton = async (button: HTMLButtonElement) => {
  await act(async () => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
};

const buttonByText = (text: string): HTMLButtonElement => {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === text
  );
  if (!button) throw new Error(`No se encontró el botón "${text}"`);
  return button as HTMLButtonElement;
};

const rowDeleteButton = (): HTMLButtonElement => {
  const button = container.querySelector<HTMLButtonElement>('button[aria-label="Eliminar entrada fire"]');
  if (!button) throw new Error('No se encontró el botón de eliminar de la fila');
  return button;
};

describe('LexiconTable - eliminación de entrada con confirmación explícita', () => {
  it('pide confirmación con el lexema y no elimina al cancelar', async () => {
    const onDeleteWord = vi.fn();
    const { render } = renderTable(onDeleteWord);
    await render();

    await clickButton(rowDeleteButton());

    expect(onDeleteWord).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('fire');
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();

    await clickButton(buttonByText('Cancelar'));

    expect(onDeleteWord).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('elimina sólo al confirmar y avisa el éxito', async () => {
    const onDeleteWord = vi.fn();
    const { utils, render } = renderTable(onDeleteWord);
    await render();

    await clickButton(rowDeleteButton());
    await clickButton(buttonByText('Eliminar'));

    expect(onDeleteWord).toHaveBeenCalledTimes(1);
    expect(onDeleteWord).toHaveBeenCalledWith('e1');
    expect(utils.showNotification).toHaveBeenCalledWith('Entrada eliminada.', 'success');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});