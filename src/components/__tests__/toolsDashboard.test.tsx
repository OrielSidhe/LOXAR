/**
 * ToolsDashboard.test.tsx — contrato tipado de las tarjetas del centro de herramientas (P1).
 *
 * Fija que `ToolCard` recibe los tipos canónicos de sus consumidores (`ReactNode`
 * para el icono, `string` para título/descripción/tooltip y `() => void` para el
 * handler), en lugar de la firma `any` que tenia antes. El tooltip se mockea para
 * hacer observable el texto que llega a la frontera sin arrastrar su estado.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

type MockProps = Record<string, unknown>;

vi.mock('../Tooltip', () => ({
  __esModule: true,
  default: ({ text, children }: MockProps) => (
    <div data-testid="tooltip" data-text={String(text)}>{children}</div>
  ),
}));

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import ToolsDashboard, { type ToolsDashboardProps } from '../ToolsDashboard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;

let container: HTMLDivElement;
let root: Root;

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const buildProps = (overrides: Partial<ToolsDashboardProps> = {}): ToolsDashboardProps => ({
  listName: 'Swadesh',
  onOpenProfile: vi.fn(),
  onOpenNeography: vi.fn(),
  onOpenInflectionModule: vi.fn(),
  onManageFunctions: vi.fn(),
  onManageHyphens: vi.fn(),
  onCompleteFunctions: vi.fn(async () => {}),
  onFillMissing: vi.fn(async () => {}),
  onAnalyzeForSuggestions: vi.fn(),
  onOpenGrammar: vi.fn(),
  onOpenTranslator: vi.fn(),
  onOpenInterlinearGloss: vi.fn(),
  onOpenSoundChangeWorkbench: vi.fn(),
  stats: { needsFunction: 3, totalIncomplete: 7 },
  disabled: false,
  onStartTour: vi.fn(),
  ...overrides,
});

const render = (props: ToolsDashboardProps): void => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<ToolsDashboard {...props} />));
};

const clickCard = (title: string): void => {
  const heading = Array.from(container.querySelectorAll('h3'))
    .find((node) => node.textContent === title);
  const button = heading?.closest('button');
  expect(button, `tarjeta "${title}"`);
  act(() => (button as HTMLButtonElement).click());
};

describe('ToolsDashboard', () => {
  it('renderiza las 11 tarjetas con titulos y tooltips del contrato tipado', () => {
    const props = buildProps();
    render(props);

    const titles = Array.from(container.querySelectorAll('h3')).map((node) => node.textContent);
    expect(titles).toHaveLength(11);
    expect(titles).toContain('Completar Funciones (3)');
    expect(titles).toContain('Perfil Generativo');
    expect(titles).toContain('Estudio de Gramática');

    const tooltips = Array.from(container.querySelectorAll('[data-testid="tooltip"]'));
    expect(tooltips).toHaveLength(11);
    expect(tooltips[0].getAttribute('data-text')).toBe(
      'Completa automáticamente las funciones gramaticales faltantes del léxico activo.'
    );
  });

  it('entrega el nombre del lexico y el handler correcto sin casts', () => {
    const props = buildProps();
    render(props);

    clickCard('Completar Funciones (3)');
    expect(props.onCompleteFunctions).toHaveBeenCalledWith('Swadesh');

    clickCard('Estudio de Gramática');
    expect(props.onOpenGrammar).toHaveBeenCalledTimes(1);
  });

  it('propaga disabled a las 11 tarjetas de herramientas', () => {
    render(buildProps({ disabled: true }));

    const buttons = Array.from(container.querySelectorAll('[data-testid="tooltip"] button'));
    expect(buttons).toHaveLength(11);
    expect(buttons.every((button) => button.disabled)).toBe(true);
  });
});
