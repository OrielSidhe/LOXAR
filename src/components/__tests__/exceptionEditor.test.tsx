// @vitest-environment jsdom
/**
 * ExceptionEditor.test.tsx — QA/beta: las dos tarjetas del editor de
 * excepciones no deben compartir el estado de la entrada elegida.
 *
 * Antes `expId` era a la vez el `<select>` de entrada del irregular y el input
 * de descripción de la excepción documentada: escribir en uno rompía el otro y
 * "+ Irregular" despachaba un entryId inexistente (un no-op silencioso). Estos
 * tests fijan el contrato con eventos reales del DOM.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import ExceptionEditor from '../ExceptionEditor';
import type { GrammarException, LexiconEntry } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const lexicon: LexiconEntry[] = [
  { ID: '1', Raíz: 'kal', Léxema: ['kala'], Categoría: 'sustantivo', Significado: ['perro'], extraData: {} },
  { ID: '2', Raíz: 'tin', Léxema: ['tini'], Categoría: 'verbo', Significado: ['correr'], extraData: {} },
];

let container: HTMLDivElement;
let root: Root;

afterEach(() => {
  document.removeEventListener('loxar:addLexicalException', listener);
  act(() => root.unmount());
  container.remove();
});

const seen: Array<{ entryId: string; featureKey: string; surfaceForm: string }> = [];
const listener = (e: Event) => {
  seen.push((e as CustomEvent).detail as { entryId: string; featureKey: string; surfaceForm: string });
};

function render(grammarExceptions: GrammarException[] = [], onChange = vi.fn()) {
  seen.length = 0;
  window.addEventListener('loxar:addLexicalException', listener);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <ExceptionEditor
        lexicon={lexicon}
        grammarExceptions={grammarExceptions}
        onGrammarExceptionsChange={onChange}
      />,
    );
  });
  return onChange;
}

/** Escritura real sobre un input/select controlado de React. */
function setControl(control: HTMLInputElement | HTMLSelectElement, value: string, eventName: string) {
  const proto = control.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter?.call(control, value);
    control.dispatchEvent(new window.Event(eventName, { bubbles: true }));
  });
}

const select = () => container.querySelector('select') as HTMLSelectElement;
const inputs = () => Array.from(container.querySelectorAll('input')) as HTMLInputElement[];
const button = (text: string) =>
  Array.from(container.querySelectorAll('button')).find(b => b.textContent?.trim() === text) as HTMLButtonElement;

function fillIrregular(entryId: string, feature = 'tense=past', form = 'fui') {
  setControl(select(), entryId, 'change');
  setControl(inputs()[0], feature, 'input');
  setControl(inputs()[1], form, 'input');
}

describe('ExceptionEditor — estado independiente por tarjeta', () => {
  it('la descripción documentada no sobrescribe la entrada elegida para el irregular', () => {
    render();
    fillIrregular('2');
    setControl(inputs()[2], 'ser/estar', 'input');

    act(() => button('+ Irregular').click());

    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual({ entryId: '2', featureKey: 'tense=past', surfaceForm: 'fui' });
  });

  it('el selector controlado se limpia tras añadir y un clic repetido no duplica', () => {
    render();
    fillIrregular('1');

    act(() => button('+ Irregular').click());
    expect(seen).toHaveLength(1);
    expect(select().value).toBe('');

    act(() => button('+ Irregular').click());
    expect(seen).toHaveLength(1);
  });

  it('añadir una excepción documentada usa su propia descripción y deja el irregular funcional', () => {
    const onChange = render();
    fillIrregular('2');
    setControl(inputs()[2], 'regla-X', 'input');

    act(() => button('+ Añadir').click());
    expect(onChange).toHaveBeenCalledTimes(1);
    const added = onChange.mock.calls[0][0] as GrammarException[];
    expect(added).toHaveLength(1);
    expect(added[0].ruleDescription).toBe('regla-X');
    expect(added[0].exceptionPattern).toBe('tense=past');
    expect(added[0].context).toBe('fui');

    fillIrregular('1', 'aspect=perf', 'hice');
    act(() => button('+ Irregular').click());
    expect(seen).toHaveLength(1);
    expect(seen[0].entryId).toBe('1');
  });

  it('no despacha si falta la entrada, el rasgo o la forma', () => {
    render();
    setControl(inputs()[0], 'tense=past', 'input');
    setControl(inputs()[1], 'fui', 'input');
    act(() => button('+ Irregular').click());
    expect(seen).toHaveLength(0);
  });
});
