import { describe, it, expect } from 'vitest';
import {
  isDeletableEdgeData,
  toRfEdges,
  type DeletableEdgeData,
} from '../graphCanvasModel';

describe('isDeletableEdgeData', () => {
  it('acepta los datos producidos por toRfEdges', () => {
    const edges = toRfEdges([
      {
        from: { node: 'conlang-root', port: 'left' },
        to: { node: 'lexicon', port: 'in' },
        color: 'purple',
      },
    ]);
    const data: unknown = edges[0]?.data;
    expect(isDeletableEdgeData(data)).toBe(true);
    const parsed = data as DeletableEdgeData;
    expect(parsed.color).toBe('purple');
    expect(parsed.static).toBe(true);
  });

  it('acepta edges dinámicos con static: false y objeto vacío', () => {
    expect(isDeletableEdgeData({ static: false })).toBe(true);
    expect(isDeletableEdgeData({})).toBe(true);
  });

  it('rechaza datos no object, null y campos con tipo inválido', () => {
    expect(isDeletableEdgeData(undefined)).toBe(false);
    expect(isDeletableEdgeData(null)).toBe(false);
    expect(isDeletableEdgeData('purple')).toBe(false);
    expect(isDeletableEdgeData({ color: 42 })).toBe(false);
    expect(isDeletableEdgeData({ static: 'yes' })).toBe(false);
  });

  it('tolera claves desconocidas sin perder las conocidas', () => {
    const data: unknown = { color: 'purple', static: false, extra: 'ignored' };
    expect(isDeletableEdgeData(data)).toBe(true);
    if (isDeletableEdgeData(data)) {
      expect(data.static).toBe(false);
    }
  });
});
