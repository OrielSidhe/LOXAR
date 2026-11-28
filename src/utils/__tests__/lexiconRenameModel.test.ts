import { describe, expect, it } from 'vitest';
import type { LexiconData } from '../../types';
import {
  getDefaultGrammarManifest, getDefaultInflectionProfile, getDefaultNeographyProfile, getDefaultProfile,
} from '../../services/normalize';
import { planLexiconRename } from '../lexiconRenameModel';

const buildLexicon = (name: string): LexiconData => ({
  entries: [],
  profile: getDefaultProfile(),
  neography: getDefaultNeographyProfile(),
  inflection: getDefaultInflectionProfile(),
  grammar: getDefaultGrammarManifest(),
  corpus: [],
  metadata: { conlangName: name, mainLanguage: 'Español' },
  wordsAddedSinceSave: 0,
  customFunctions: [],
  schemaVersion: 1,
});

describe('planLexiconRename', () => {
  it('renombra la clave, actualiza metadata y el active sin mutar el estado anterior', () => {
    const first = buildLexicon('Primero');
    const second = buildLexicon('Segundo');
    const lexicons = { Primero: first, Segundo: second };

    const plan = planLexiconRename(lexicons, 'Primero', 'Primero', 'Nuevo');

    expect(plan).not.toBeNull();
    expect(Object.keys(plan!.lexicons)).toEqual(['Nuevo', 'Segundo']);
    expect(plan!.names).toEqual(['Nuevo', 'Segundo']);
    expect(plan!.activeName).toBe('Nuevo');
    expect(plan!.renamed.metadata.conlangName).toBe('Nuevo');
    expect(plan!.renamed).not.toBe(first);
    expect(first.metadata.conlangName).toBe('Primero');
    expect(lexicons.Nuevo).toBeUndefined();
    expect(plan!.lexicons.Segundo).toBe(second);
  });

  it('renombrar un léxico inactivo conserva el léxico activo', () => {
    const plan = planLexiconRename({ Primero: buildLexicon('Primero'), Segundo: buildLexicon('Segundo') }, 'Segundo', 'Primero', 'Nuevo');

    expect(plan?.activeName).toBe('Segundo');
    expect(Object.keys(plan!.lexicons)).toEqual(['Nuevo', 'Segundo']);
  });

  it('devuelve null para no-ops y nombres inexistentes o duplicados', () => {
    const lexicons = { Primero: buildLexicon('Primero') };

    expect(planLexiconRename(lexicons, 'Primero', 'Primero', 'Primero')).toBeNull();
    expect(planLexiconRename(lexicons, 'Primero', 'Primero', '')).toBeNull();
    expect(planLexiconRename(lexicons, 'Primero', 'Inexistente', 'Nuevo')).toBeNull();
    expect(planLexiconRename({ ...lexicons, Nuevo: buildLexicon('Nuevo') }, 'Primero', 'Primero', 'Nuevo')).toBeNull();
  });
});
