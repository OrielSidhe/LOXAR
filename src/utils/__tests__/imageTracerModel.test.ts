import { describe, expect, it } from 'vitest';
import { extractSvgPaths } from '../imageTracerModel';

describe('extractSvgPaths', () => {
  it('extrae la ruta de un SVG con un solo path', () => {
    expect(extractSvgPaths('<svg><path d="M0 0L10 10"/></svg>')).toBe('M0 0L10 10');
  });

  it('concatena todas las capas con un espacio', () => {
    const svg = '<svg><path d="M0 0L1 1"/><path d="M2 2L3 3"/><path d="M4 4L5 5"/></svg>';
    expect(extractSvgPaths(svg)).toBe('M0 0L1 1 M2 2L3 3 M4 4L5 5');
  });

  it('devuelve una cadena vacia cuando no hay paths', () => {
    expect(extractSvgPaths('<svg></svg>')).toBe('');
    expect(extractSvgPaths('')).toBe('');
  });

  it('conserva comandos relativos, decimales y espacios internos', () => {
    const svg = '<path d="m 1.5 2.25 c 0 0 1.25 -2 3 0 z"/>';
    expect(extractSvgPaths(svg)).toBe('m 1.5 2.25 c 0 0 1.25 -2 3 0 z');
  });
});
