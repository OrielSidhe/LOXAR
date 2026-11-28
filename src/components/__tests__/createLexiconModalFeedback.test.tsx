// @vitest-environment jsdom
/**
 * createLexiconModalFeedback.test.tsx — QA/beta: un alta fallida no debe cerrar
 * el modal ni descartar lo escrito.
 *
 * Regresión: `handleSubmit` llamaba a `onCreate()` y después a `onClose()` sin
 * mirar el resultado. Con un nombre duplicado el handler notificaba el error,
 * pero el modal se desmontaba igual y el usuario tenía que reescribir nombre e
 * idioma. Ahora el cierre queda condicionado a que `onCreate` devuelva `true`.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import CreateLexiconModal from '../CreateLexiconModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render(onCreate: (name: string, language: string) => boolean, onClose = vi.fn()) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(<CreateLexiconModal onCreate={onCreate} onClose={onClose} />);
  });
  return onClose;
}

function setControl(control: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(control, value);
    control.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

function fill(name: string, language = 'Español') {
  const inputs = Array.from(container.querySelectorAll('input')) as HTMLInputElement[];
  setControl(inputs[0], name);
  setControl(inputs[1], language);
}

function submit() {
  const form = container.querySelector('form') as HTMLFormElement;
  act(() => {
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  });
}

describe('CreateLexiconModal — cierre sólo tras alta confirmada', () => {
  it('un nombre duplicado mantiene el modal abierto y preserva lo escrito', () => {
    const onCreate = vi.fn(() => false);
    const onClose = render(onCreate);

    fill('  Mi Conlang  ', '  Nahuatl  ');
    submit();

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith('Mi Conlang', 'Nahuatl');
    expect(onClose).not.toHaveBeenCalled();
    const inputs = Array.from(container.querySelectorAll('input')) as HTMLInputElement[];
    expect(inputs[0].value).toBe('  Mi Conlang  ');
    expect(inputs[1].value).toBe('  Nahuatl  ');
  });

  it('un alta exitosa cierra el modal una sola vez', () => {
    const onCreate = vi.fn(() => true);
    const onClose = render(onCreate);

    fill('Mi Conlang');
    submit();

    expect(onCreate).toHaveBeenCalledWith('Mi Conlang', 'Español');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('la validación local sigue bloqueando un nombre vacío sin llamar a onCreate', () => {
    const onCreate = vi.fn(() => true);
    const onClose = render(onCreate);

    fill('   ');
    submit();

    expect(onCreate).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(container.textContent).toContain('El nombre del léxico es obligatorio.');
  });
});
