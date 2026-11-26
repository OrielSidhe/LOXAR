import { describe, it, expect } from 'vitest';
import { parseAiGraphPayload } from '../aiMapperModel';

describe('parseAiGraphPayload', () => {
  it('devuelve null cuando el payload no es un objeto o no tiene nodos utilizables', () => {
    expect(parseAiGraphPayload(null)).toBeNull();
    expect(parseAiGraphPayload('no-json')).toBeNull();
    expect(parseAiGraphPayload({ nodes: [] })).toBeNull();
    expect(parseAiGraphPayload({ nodes: 'x' })).toBeNull();
    expect(parseAiGraphPayload({ nodes: [null, 5] })).toBeNull();
  });

  it('normaliza geometría y catálogos inválidos conservando campos opcionales', () => {
    const payload = {
      nodes: [{
        id: 'n1', type: 'clause', role: 'sujeto', label: 'S', x: 10, y: 20,
        children: [], color: '#ffffff', literalForm: 'ka', features: { caso: 'nom' },
      }],
      connections: [{ id: 'c1', fromId: 'n1', toId: 'n1', connectionType: 'agreement' }],
    };
    const result = parseAiGraphPayload(payload);
    expect(result?.nodes[0]).toMatchObject({
      id: 'n1', type: 'clause', role: 'sujeto', x: 10, y: 20,
      literalForm: 'ka', features: { caso: 'nom' },
    });
    expect(result?.connections[0].connectionType).toBe('agreement');
  });

  it('sustituye coordenadas no finitas y genera ids únicos para nodos sin id', () => {
    const result = parseAiGraphPayload({
      nodes: [{ type: 'otro', x: NaN, y: Infinity, children: [{}] }],
      connections: [7, { fromId: 'a', toId: 'b', connectionType: 'weird' }],
    });
    expect(result?.nodes).toHaveLength(1);
    expect(result?.nodes[0].type).toBe('word');
    expect(result?.nodes[0].x).toBe(0);
    expect(result?.nodes[0].y).toBe(0);
    expect(result?.nodes[0].color).toBeTruthy();
    expect(result?.nodes[0].id).not.toBe(result?.nodes[0].children[0].id);
    expect(result?.connections).toHaveLength(1);
    expect(result?.connections[0]).toMatchObject({
      connectionType: 'dependency', fromId: 'a', toId: 'b',
    });
  });

  it('acepta un payload sin conexiones y mantiene hijos anidados', () => {
    const result = parseAiGraphPayload({
      nodes: [{ id: 'root', label: 'O', children: [{ id: 'child', label: 'V' }] }],
    });
    expect(result?.connections).toEqual([]);
    expect(result?.nodes[0].children[0].label).toBe('V');
  });
});
