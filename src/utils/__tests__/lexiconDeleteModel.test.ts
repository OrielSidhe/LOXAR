import { describe, it, expect } from 'vitest';
import type { LexiconData } from '../../types';
import { planLexiconDeletion } from '../lexiconDeleteModel';

const lexicon = (name: string): LexiconData => ({ metadata: { conlangName: name } } as LexiconData);

describe('planLexiconDeletion', () => {
  it('elimina el léxico activo y promueve al primero restante sin mutar el estado previo', () => {
    const original = { Primero: lexicon('Primero'), Segundo: lexicon('Segundo'), Tercero: lexicon('Tercero') };

    const plan = planLexiconDeletion(original, 'Primero', 'Primero');

    expect(plan).not.toBeNull();
    expect(plan!.names).toEqual(['Segundo', 'Tercero']);
    expect(plan!.activeName).toBe('Segundo');
    expect(Object.keys(plan!.lexicons)).toEqual(['Segundo', 'Tercero']);
    expect(Object.keys(original)).toEqual(['Primero', 'Segundo', 'Tercero']);
    expect(plan!.lexicons.Primero).toBeUndefined();
    expect(original.Primero.metadata.conlangName).toBe('Primero');
  });

  it('eliminar un léxico inactivo conserva el activo', () => {
    const original = { Primero: lexicon('Primero'), Segundo: lexicon('Segundo') };

    const plan = planLexiconDeletion(original, 'Primero', 'Segundo');

    expect(plan).not.toBeNull();
    expect(plan!.names).toEqual(['Primero']);
    expect(plan!.activeName).toBe('Primero');
  });

  it('al borrar el último léxico el activo queda nulo', () => {
    const plan = planLexiconDeletion({ Unico: lexicon('Unico') }, 'Unico', 'Unico');

    expect(plan).not.toBeNull();
    expect(plan!.names).toEqual([]);
    expect(plan!.activeName).toBeNull();
  });

  it('un léxico inexistente o un nombre vacío devuelve null', () => {
    const original = { Primero: lexicon('Primero') };

    expect(planLexiconDeletion(original, 'Primero', 'Inexistente')).toBeNull();
    expect(planLexiconDeletion(original, 'Primero', '')).toBeNull();
  });
});
