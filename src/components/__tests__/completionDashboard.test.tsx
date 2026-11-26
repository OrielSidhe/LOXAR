/**
 * completionDashboard.test.tsx — contrato tipado de las tarjetas del resumen (P1).
 *
 * Fija que `StatCard` recibe los tipos canonicos de sus consumidores (`ReactNode`
 * para valor/icono, `string` para titulo/subtexto/tendencia y `() => void` para el
 * handler) en lugar de la firma `any` que tenia antes. Sin cambios de comportamiento:
 * se comprueba que las cuatro tarjetas renderizan y que solo las clickables
 * entregan su navegacion.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import CompletionDashboard, { type StatCardProps } from '../CompletionDashboard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;

let container: HTMLDivElement;
let root: Root;

const buildStats = () => ({
  total: 100,
  needsFunction: 3,
  totalIncomplete: 25,
  wordsAddedCount: 5,
});

const buildProps = () => ({
  stats: buildStats(),
  onOpenReport: vi.fn(),
  onOpenAiAssistant: vi.fn(),
  onNavigateComplete: vi.fn(),
  onNavigateFunctions: vi.fn(),
  onGenerateWords: vi.fn(),
  onBackup: vi.fn(),
});

const render = (props: ReturnType<typeof buildProps>): void => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<CompletionDashboard {...props} />));
};

const cardByTitle = (title: string): HTMLDivElement => {
  const label = Array.from(container.querySelectorAll('p'))
    .find((node) => node.textContent === title);
  expect(label, `titulo "${title}"`).toBeDefined();
  const card = label?.closest('div.rounded-2xl') as HTMLDivElement | null;
  expect(card, `contenedor de "${title}"`).not.toBeNull();
  return card as HTMLDivElement;
};

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('CompletionDashboard', () => {
  it('renderiza las 4 tarjetas con valores y tendencias del contrato tipado', () => {
    const sample: StatCardProps = {
      title: 'Contrato',
      value: 7,
      subtext: 'ejemplo',
      icon: <span />,
      trend: '+1',
      onClick: () => {},
      clickable: true,
    };
    expect(sample.value).toBe(7);

    render(buildProps());

    const titles = Array.from(container.querySelectorAll('div.rounded-2xl'))
      .slice(0, 4)
      .map((card) => card.querySelector('p')?.textContent);
    expect(titles).toEqual([
      'Total de Entradas',
      'Tasa de Completitud',
      'Funciones Faltantes',
      'Sesión Actual',
    ]);

    const totalCard = cardByTitle('Total de Entradas');
    expect(totalCard.textContent).toContain('100');
    expect(totalCard.textContent).toContain('Palabras registradas');
    expect(totalCard.textContent).toContain('+5');

    const rateCard = cardByTitle('Tasa de Completitud');
    expect(rateCard.textContent).toContain('75.0%');
    expect(rateCard.textContent).toContain('25 entradas incompletas');
    expect(rateCard.textContent).toContain('Atención');
  });

  it('entrega la navegacion sin casts solo en las tarjetas clickables', () => {
    const props = buildProps();
    render(props);

    const rateCard = cardByTitle('Tasa de Completitud');
    expect(rateCard.className).toContain('cursor-pointer');
    act(() => rateCard.click());
    expect(props.onNavigateComplete).toHaveBeenCalledTimes(1);

    const functionsCard = cardByTitle('Funciones Faltantes');
    expect(functionsCard.className).toContain('cursor-pointer');
    act(() => functionsCard.click());
    expect(props.onNavigateFunctions).toHaveBeenCalledTimes(1);

    const sessionCard = cardByTitle('Sesión Actual');
    expect(sessionCard.className).not.toContain('cursor-pointer');
    act(() => sessionCard.click());
    expect(props.onNavigateComplete).toHaveBeenCalledTimes(1);
    expect(props.onNavigateFunctions).toHaveBeenCalledTimes(1);
  });
});
