/**
 * clauseProfileStore.test.ts
 * ----------------------------------------------------------------------------
 * Creación de gramáticas desde cero: el perfil se construye SOLO con las
 * operaciones del store (nada de Markdown, nada de documentos importados),
 * persiste en el manifiesto vía normalize, y el motor lo consume tal cual.
 * Todos los fixtures son sintéticos (una lengua de juguete inventada aquí).
 * ----------------------------------------------------------------------------
 */
import { describe, expect, it } from 'vitest';
import {
  agregarEnchufe,
  agregarLetraAlOrden,
  agregarPerfilAlManifiesto,
  actualizarEnchufe,
  crearPerfilEnBlanco,
  letrasDelOrden,
  moverLetraEnOrden,
  perfilConOrden,
  quitarEnchufe,
  quitarLetraDelOrden,
  quitarPerfilDelManifiesto,
  renombrarEnchufe,
  renombrarPerfil,
  reemplazarPerfilEnManifiesto,
  type LetraPlantilla,
} from '../clauseProfileStore';
import { exportarPerfilMd, importarPerfilMd, realizarClausula, type PerfilLengua } from '../clauseEngine';
import { normalizeGrammarManifest, normalizeLexiconData, getDefaultGrammarManifest } from '../normalize';
import type { ConlangLexiconEntry } from '../conlangDocImporter';
import type { GrammarManifest } from '../../types';

const entrada = (forma: string, significado: string): ConlangLexiconEntry => ({
  forma,
  categoria: 'sustantivo',
  significado,
  line: 1,
  formato: 'parentesis',
});

/** Lengua de juguete construida desde cero, solo con el store. */
const perfilDeJuguete = (): PerfilLengua => {
  let perfil = crearPerfilEnBlanco('Lengua de juguete');
  perfil = agregarEnchufe(perfil, {
    nombre: 'SUJETO',
    glosa: 'quien actúa',
    rolBase: 'actor',
    marcado: 'cero',
  });
  perfil = agregarEnchufe(perfil, {
    nombre: 'OBJETO',
    glosa: 'lo afectado',
    rolBase: 'paciente',
    marcado: 'particula',
    particula: 'ka',
  });
  perfil = agregarEnchufe(perfil, {
    nombre: 'EN',
    glosa: 'en, sobre',
    rolBase: 'circunstancia',
    marcado: 'caso',
    sufijo: '-ta',
  });
  perfil = perfilConOrden(perfil, 'A V P C');
  return perfil;
};

describe('crear una gramática desde cero (store de perfiles)', () => {
  it('el perfil en blanco nace vacío, con orden A V P y sin enchufes', () => {
    const perfil = crearPerfilEnBlanco('  Lengua del río  ');
    expect(perfil).toEqual({ nombre: 'Lengua del río', orden: 'A V P', enchufes: {} });
    expect(() => crearPerfilEnBlanco('   ')).toThrow('necesita un nombre');
  });

  it('agregar enchufes de cada tipo de marca, sin mutar el perfil original', () => {
    const vacio = crearPerfilEnBlanco('Juguete');
    const perfil = perfilDeJuguete();
    expect(Object.keys(vacio.enchufes)).toHaveLength(0);
    expect(perfil.enchufes['SUJETO']).toEqual({ nombre: 'SUJETO', glosa: 'quien actúa', rolBase: 'actor', marcado: 'cero' });
    expect(perfil.enchufes['OBJETO'].particula).toBe('ka');
    expect(perfil.enchufes['EN'].sufijo).toBe('-ta');
  });

  it('la marca queda coherente: sufijo solo con «caso», partícula solo con «particula»', () => {
    let perfil = crearPerfilEnBlanco('Juguete');
    perfil = agregarEnchufe(perfil, {
      nombre: 'EN',
      glosa: 'en',
      rolBase: 'circunstancia',
      marcado: 'particula',
      particula: 'ta',
      sufijo: '-x',
    });
    expect(perfil.enchufes['EN'].sufijo).toBeUndefined();
    perfil = actualizarEnchufe(perfil, 'EN', { marcado: 'caso', sufijo: '-ta' });
    expect(perfil.enchufes['EN']).toEqual({
      nombre: 'EN',
      glosa: 'en',
      rolBase: 'circunstancia',
      marcado: 'caso',
      sufijo: '-ta',
    });
  });

  it('un enchufe duplicado es error explícito, no sobrescritura silenciosa', () => {
    const perfil = perfilDeJuguete();
    expect(() =>
      agregarEnchufe(perfil, { nombre: 'EN', glosa: 'otra', rolBase: 'circunstancia', marcado: 'cero' }),
    ).toThrow('Ya existe un enchufe llamado «EN»');
  });

  it('renombrar un enchufe conserva su lugar y actualiza su def', () => {
    const perfil = renombrarEnchufe(perfilDeJuguete(), 'EN', 'SOBRE');
    expect(Object.keys(perfil.enchufes)).toEqual(['SUJETO', 'OBJETO', 'SOBRE']);
    expect(perfil.enchufes['SOBRE'].nombre).toBe('SOBRE');
    expect(() => renombrarEnchufe(perfil, 'SOBRE', 'OBJETO')).toThrow('Ya existe un enchufe');
  });

  it('quitar un enchufe inexistente es error explícito', () => {
    const perfil = quitarEnchufe(perfilDeJuguete(), 'EN');
    expect(Object.keys(perfil.enchufes)).toEqual(['SUJETO', 'OBJETO']);
    expect(() => quitarEnchufe(perfil, 'EN')).toThrow('no existe');
  });

  it('la plantilla de orden se reordena por letras y se guarda espaciada', () => {
    expect(letrasDelOrden('A V P')).toEqual(['A', 'V', 'P']);
    expect(letrasDelOrden('AVP')).toEqual(['A', 'V', 'P'] as LetraPlantilla[]);
    expect(moverLetraEnOrden('A V P', 'P', -1)).toBe('A P V');
    expect(moverLetraEnOrden('A V P', 'A', -1)).toBe('A V P');
    expect(agregarLetraAlOrden('A V P', 'C')).toBe('A V P C');
    expect(agregarLetraAlOrden('A V P', 'V')).toBe('A V P');
    expect(quitarLetraDelOrden('A V P C', 'C')).toBe('A V P');
    expect(quitarLetraDelOrden('V', 'V')).toBe('V');
    expect(renombrarPerfil(perfilDeJuguete(), 'Otro nombre').nombre).toBe('Otro nombre');
  });
});

describe('el perfil vive en el manifiesto y persiste con normalize', () => {
  it('agregar / reemplazar / quitar perfiles sin mutar el manifiesto original', () => {
    const base: GrammarManifest = getDefaultGrammarManifest();
    const conUno = agregarPerfilAlManifiesto(base, 'Lengua de juguete');
    expect(base.clauseProfiles).toBeUndefined();
    expect(conUno.clauseProfiles).toHaveLength(1);
    expect(() => agregarPerfilAlManifiesto(conUno, 'Lengua de juguete')).toThrow('Ya existe un perfil');

    const editado = reemplazarPerfilEnManifiesto(conUno, 'Lengua de juguete', perfilDeJuguete());
    expect(Object.keys(editado.clauseProfiles![0].enchufes)).toHaveLength(3);

    const sinPerfiles = quitarPerfilDelManifiesto(editado, 'Lengua de juguete');
    expect(sinPerfiles.clauseProfiles).toEqual([]);
    expect(() => quitarPerfilDelManifiesto(sinPerfiles, 'Lengua de juguete')).toThrow('no existe');
  });

  it('normalizeGrammarManifest conserva los perfiles tal cual', () => {
    const manifest = agregarPerfilAlManifiesto(getDefaultGrammarManifest(), 'Lengua de juguete');
    const completo = reemplazarPerfilEnManifiesto(manifest, 'Lengua de juguete', perfilDeJuguete());
    const normalizado = normalizeGrammarManifest(JSON.parse(JSON.stringify(completo)));
    expect(normalizado.clauseProfiles).toEqual([perfilDeJuguete()]);
  });

  it('un manifiesto sin perfiles carga igual que antes (sin la clave)', () => {
    const normalizado = normalizeGrammarManifest(getDefaultGrammarManifest());
    expect(normalizado.clauseProfiles).toBeUndefined();
  });

  it('los perfiles sobreviven al viaje completo de LexiconData', () => {
    const manifest = reemplazarPerfilEnManifiesto(
      agregarPerfilAlManifiesto(getDefaultGrammarManifest(), 'Lengua de juguete'),
      'Lengua de juguete',
      perfilDeJuguete(),
    );
    const data = normalizeLexiconData(
      { entries: [], grammar: JSON.parse(JSON.stringify(manifest)) },
      'Juguete',
      'Español',
    );
    expect(data.grammar.clauseProfiles).toEqual([perfilDeJuguete()]);
  });
});

describe('el motor consume el perfil creado desde cero, tal cual', () => {
  it('realiza una cláusula de juguete: orden, partícula, sufijo y concordancia', () => {
    const perfil = perfilDeJuguete();
    const lexico = [
      entrada('nur', 'sol'),
      entrada('lum-', 'brillar'),
      entrada('mar', 'mar'),
      entrada('pel', 'piedra'),
      entrada('ran', 'grande'),
    ];
    const r = realizarClausula(
      {
        accion: 'brillar',
        formaVerbal: 'lum',
        piezas: [
          { id: '1', enchufe: 'SUJETO', lex: 'sol' },
          { id: '2', enchufe: 'OBJETO', lex: 'mar' },
          { id: '3', enchufe: 'EN', lex: 'piedra', calificadores: [{ lex: 'grande' }] },
        ],
      },
      perfil,
      lexico,
    );
    expect(r.texto).toBe('nur lum ka mar pelta ranta.');
    expect(r.huecos).toEqual([]);
    expect(r.preguntas).toEqual([]);
  });

  it('la ida y vuelta Markdown del perfil creado es idéntica', () => {
    const perfil = perfilDeJuguete();
    const md = exportarPerfilMd(perfil);
    expect(importarPerfilMd(md)).toEqual(perfil);
    expect(exportarPerfilMd(importarPerfilMd(md))).toBe(md);
  });
});
