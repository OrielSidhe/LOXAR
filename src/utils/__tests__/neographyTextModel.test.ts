import { describe, it, expect } from 'vitest';
import {
  applyLigatures,
  mapToGlyphIds,
  resolveTextLayout,
  type NeographyTextLayout,
} from '../neographyTextModel';

describe('resolveTextLayout', () => {
  const horizontalLtr: NeographyTextLayout = {
    direction: 'ltr',
    writingMode: 'horizontal-tb',
    unicodeBidi: 'plaintext',
  };

  it('usa ltr horizontal por defecto y con ltr explícito', () => {
    expect(resolveTextLayout(undefined)).toEqual(horizontalLtr);
    expect(resolveTextLayout('ltr')).toEqual(horizontalLtr);
  });

  it('traduce rtl a direction rtl horizontal', () => {
    expect(resolveTextLayout('rtl')).toEqual({
      direction: 'rtl',
      writingMode: 'horizontal-tb',
      unicodeBidi: 'plaintext',
    });
  });

  it('traduce ttb a writing-mode vertical en vez de un direction inválido', () => {
    const layout = resolveTextLayout('ttb');
    expect(layout.direction).toBe('ltr');
    expect(layout.writingMode).toBe('vertical-rl');
    expect(layout.unicodeBidi).toBe('plaintext');
  });
});

describe('applyLigatures', () => {
  it('devuelve el texto original sin ligaduras', () => {
    expect(applyLigatures('abc', {})).toBe('abc');
  });

  it('aplica la ligadura más larga primero', () => {
    expect(applyLigatures('ab a', { a: 'Y', ab: 'X' })).toBe('X Y');
  });

  it('ignora claves vacías o solo espacios', () => {
    expect(applyLigatures('a b', { '': 'V', '  ': 'W', a: 'X' })).toBe('X b');
  });
});

describe('mapToGlyphIds', () => {
  it('conserva caracteres sin mapa y aplica el mapping más largo primero', () => {
    expect(mapToGlyphIds('ab a', { a: 'A', ab: 'Z' })).toBe('Z A');
  });

  it('ignora la clave vacía', () => {
    expect(mapToGlyphIds('a', { '': 'V', a: 'A' })).toBe('A');
  });
});
