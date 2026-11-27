/**
 * projectFileValidation.test.ts — frontera de confianza de `.loxar`.
 *
 * `projectFromJson` es sólo `JSON.parse`: sin este guard, abrir cualquier JSON
 * (p.ej. `{}`) anunciaba "Proyecto abierto" sin cargar nada.
 */
import { describe, it, expect } from 'vitest';
import { createEmptyProject, isLoxarProject, projectFromJson, projectToJson } from '../projectFile';

describe('isLoxarProject', () => {
  it('acepta un proyecto creado por la propia app, serializado y parseado', () => {
    const project = projectFromJson(projectToJson(createEmptyProject('Elyr', 'Español')));

    expect(isLoxarProject(project)).toBe(true);
  });

  it('acepta un proyecto heredado sin campo version', () => {
    expect(isLoxarProject({ conlangName: 'Elyr', lexicons: {} })).toBe(true);
  });

  it('rechaza primitivos, arreglos y nulo', () => {
    expect(isLoxarProject(null)).toBe(false);
    expect(isLoxarProject(undefined)).toBe(false);
    expect(isLoxarProject(42)).toBe(false);
    expect(isLoxarProject('proyecto')).toBe(false);
    expect(isLoxarProject([])).toBe(false);
  });

  it('rechaza objetos que no tienen la forma mínima de un proyecto', () => {
    expect(isLoxarProject({})).toBe(false);
    expect(isLoxarProject({ conlangName: 'Elyr' })).toBe(false);
    expect(isLoxarProject({ lexicons: {} })).toBe(false);
    expect(isLoxarProject({ conlangName: 'Elyr', lexicons: [] })).toBe(false);
    expect(isLoxarProject({ conlangName: 7, lexicons: {} })).toBe(false);
  });

  it('reduce el tipo a LoxarProject para el consumidor tipado', () => {
    const raw: unknown = { conlangName: 'Elyr', lexicons: {} };
    expect(isLoxarProject(raw)).toBe(true);
    if (isLoxarProject(raw)) {
      const conlangName: string = raw.conlangName;
      expect(conlangName).toBe('Elyr');
    }
  });
});

describe('projectFromJson', () => {
  it('devuelve null ante JSON inválido', () => {
    expect(projectFromJson('{')).toBeNull();
  });

  it('no valida la forma: por eso el guard debe aplicarse en la frontera', () => {
    expect(projectFromJson('{}')).toEqual({});
    expect(isLoxarProject(projectFromJson('{}'))).toBe(false);
  });
});
