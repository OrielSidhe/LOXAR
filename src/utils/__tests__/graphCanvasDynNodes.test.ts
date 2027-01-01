/**
 * graphCanvasDynNodes.test.ts — FIX uso real (paleta de módulos).
 *
 * Contrato de los nodos dinámicos soltados desde la paleta:
 *  - se construyen por una única vía (`buildDynNode`), la misma para el drop
 *    y para la restauración desde el almacenamiento;
 *  - se persisten como dato del proyecto, por conlang, en localStorage
 *    (mismo mecanismo que las colecciones), con guardas de runtime al leer;
 *  - la serialización omite los nodos estáticos del árbol raíz.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { Node } from 'reactflow';
import {
  DYNAMIC_NODE_PORTS,
  buildDynNode,
  dynModuleTypeOf,
  dynNodesStorageKey,
  parseStoredDynNodes,
  readStoredDynNodes,
  serializeDynNodes,
  writeStoredDynNodes,
  type NodeCallbacks,
} from '../graphCanvasModel';

// ─── localStorage mock (mismo patrón que floatingWidget.test.ts) ────────────
const store: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
  clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  key: (i: number) => Object.keys(store)[i] ?? null,
  get length() { return Object.keys(store).length; },
};
Object.defineProperty(globalThis, 'localStorage', { value: mockLocalStorage, writable: true });

const callbacks: NodeCallbacks = { level: 'root' };

const rfNode = (id: string, x: number, y: number): Node => ({
  id,
  type: 'moduleNode',
  data: {},
  position: { x, y },
});

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
});

describe('dynModuleTypeOf', () => {
  it('extrae el tipo de módulo de un id dinámico válido', () => {
    expect(dynModuleTypeOf('dyn_lexicon_1735689600000')).toBe('lexicon');
    expect(dynModuleTypeOf('dyn_grammar_1')).toBe('grammar');
    expect(dynModuleTypeOf('dyn_neography_42')).toBe('neography');
  });

  it('devuelve null para nodos estáticos y tipos desconocidos', () => {
    expect(dynModuleTypeOf('grammar')).toBeNull();
    expect(dynModuleTypeOf('conlang-root')).toBeNull();
    expect(dynModuleTypeOf('dyn_workbench_1')).toBeNull();
    expect(dynModuleTypeOf('dyn__1')).toBeNull();
  });
});

describe('buildDynNode — única vía de construcción (drop y restauración)', () => {
  it('un dinámico de gramática usa grammarNode, como en el drop original (D6)', () => {
    const node = buildDynNode('dyn_grammar_7', 'grammar', { x: 10, y: 20 }, callbacks);

    expect(node.type).toBe('grammarNode');
    expect(node.position).toEqual({ x: 10, y: 20 });
    expect(node.draggable).toBe(true);
  });

  it('el resto de módulos usa moduleNode con la etiqueta del catálogo y ambos puertos', () => {
    const node = buildDynNode('dyn_phonology_7', 'phonology', { x: 1, y: 2 }, callbacks);
    const data = node.data as { node: { label: string; level: string; ports: unknown }; level: string };

    expect(node.type).toBe('moduleNode');
    expect(data.node.label).toBe('Fonología');
    expect(data.node.level).toBe('root');
    expect(data.node.ports).toBe(DYNAMIC_NODE_PORTS);
    expect(data.level).toBe('root');
  });
});

describe('serializeDynNodes', () => {
  it('solo serializa nodos dinámicos, con su tipo y posición', () => {
    const nodes = [
      rfNode('conlang-root', 400, 300),
      rfNode('grammar', 500, 20),
      rfNode('dyn_lexicon_99', 120, 340),
      rfNode('dyn_semantics_100', 640, 80),
    ];

    expect(serializeDynNodes(nodes)).toEqual([
      { id: 'dyn_lexicon_99', type: 'lexicon', x: 120, y: 340 },
      { id: 'dyn_semantics_100', type: 'semantics', x: 640, y: 80 },
    ]);
  });
});

describe('persistencia por conlang (localStorage, patrón colecciones)', () => {
  it('ida y vuelta: lo escrito para un conlang se lee igual y no contamina a otro', () => {
    writeStoredDynNodes('Drwydel', [{ id: 'dyn_lexicon_1', type: 'lexicon', x: 5, y: 6 }]);

    expect(readStoredDynNodes('Drwydel')).toEqual([
      { id: 'dyn_lexicon_1', type: 'lexicon', x: 5, y: 6 },
    ]);
    expect(readStoredDynNodes('Quavanol')).toEqual([]);
    expect(localStorage.getItem(dynNodesStorageKey('Drwydel'))).not.toBeNull();
  });

  it('sin nombre de conlang no escribe ni lee nada', () => {
    writeStoredDynNodes(null, [{ id: 'dyn_lexicon_1', type: 'lexicon', x: 0, y: 0 }]);
    writeStoredDynNodes(undefined, [{ id: 'dyn_lexicon_1', type: 'lexicon', x: 0, y: 0 }]);

    expect(Object.keys(store)).toHaveLength(0);
    expect(readStoredDynNodes(null)).toEqual([]);
    expect(readStoredDynNodes(undefined)).toEqual([]);
  });

  it('parseStoredDynNodes filtra entradas malformadas y tolera basura', () => {
    expect(parseStoredDynNodes(null)).toEqual([]);
    expect(parseStoredDynNodes('no-json')).toEqual([]);
    expect(parseStoredDynNodes('{"a":1}')).toEqual([]);

    const raw = JSON.stringify([
      { id: 'dyn_lexicon_1', type: 'lexicon', x: 1, y: 2 },
      { id: 'grammar', type: 'grammar', x: 0, y: 0 },
      { id: 'dyn_lexicon_2', type: 'inventado', x: 0, y: 0 },
      { id: 'dyn_lexicon_3', type: 'lexicon', x: '10', y: 0 },
      { id: 'dyn_lexicon_4', type: 'lexicon', x: 3 },
      null,
      'dyn_lexicon_5',
    ]);

    expect(parseStoredDynNodes(raw)).toEqual([
      { id: 'dyn_lexicon_1', type: 'lexicon', x: 1, y: 2 },
    ]);
  });

  it('un nodo restaurado desde el almacenamiento se reconstruye igual que uno recién soltado', () => {
    writeStoredDynNodes('Drwydel', [{ id: 'dyn_grammar_55', type: 'grammar', x: 300, y: 150 }]);
    const [stored] = readStoredDynNodes('Drwydel');

    const restored = buildDynNode(stored.id, stored.type, { x: stored.x, y: stored.y }, callbacks);
    const fresh = buildDynNode('dyn_grammar_55', 'grammar', { x: 300, y: 150 }, callbacks);

    expect(restored).toEqual(fresh);
  });
});
