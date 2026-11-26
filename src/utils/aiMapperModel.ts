/**
 * aiMapperModel.ts — frontera de validación del JSON que devuelve la IA al
 * convertir prosa en un árbol sintáctico (AiMapperModal).
 *
 * La respuesta es JSON sin forma garantizada: se normalizan los campos que el
 * canvas necesita (id, posición, color, hijos) y se conservan los opcionales.
 * Ningún valor del payload se confía sin comprobación previa.
 */
import type { NodeType, SyntaxConnection, SyntaxNode } from '../types';

type UnknownRecord = Record<string, unknown>;

export interface AiGraphPayload {
  nodes: SyntaxNode[];
  connections: SyntaxConnection[];
}

const NODE_TYPES: readonly NodeType[] = ['clause', 'phrase', 'word', 'morpheme'];
const CONNECTION_TYPES: readonly SyntaxConnection['connectionType'][] = [
  'dependency',
  'agreement',
  'movement',
];
const DEFAULT_NODE_COLOR = '#8b5cf6';

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const isNodeType = (value: unknown): value is NodeType =>
  typeof value === 'string' && (NODE_TYPES as readonly string[]).includes(value);

const isConnectionType = (value: unknown): value is SyntaxConnection['connectionType'] =>
  typeof value === 'string' && (CONNECTION_TYPES as readonly string[]).includes(value);

const normalizeNode = (value: UnknownRecord, nextId: () => string): SyntaxNode => {
  const children = Array.isArray(value.children)
    ? value.children.filter(isRecord).map(child => normalizeNode(child, nextId))
    : [];
  // Cast justificado: los campos obligatorios se normalizan aquí y el spread
  // conserva los opcionales del JSON de IA sin forma garantizada.
  return {
    ...value,
    id: asString(value.id) || nextId(),
    type: isNodeType(value.type) ? value.type : 'word',
    role: asString(value.role),
    label: asString(value.label),
    x: isFiniteNumber(value.x) ? value.x : 0,
    y: isFiniteNumber(value.y) ? value.y : 0,
    children,
    color: asString(value.color, DEFAULT_NODE_COLOR),
  } as unknown as SyntaxNode;
};

const normalizeConnection = (value: UnknownRecord, nextId: () => string): SyntaxConnection => {
  // Cast justificado: se canonicalizan todos los campos obligatorios y se
  // preservan claves adicionales del JSON devuelto por el modelo.
  return {
    ...value,
    id: asString(value.id) || nextId(),
    fromId: asString(value.fromId),
    toId: asString(value.toId),
    connectionType: isConnectionType(value.connectionType) ? value.connectionType : 'dependency',
    label: asString(value.label),
  } as unknown as SyntaxConnection;
};

/** Parsea un payload de IA; devuelve null cuando no hay nodos utilizables. */
export const parseAiGraphPayload = (value: unknown): AiGraphPayload | null => {
  if (!isRecord(value) || !Array.isArray(value.nodes) || value.nodes.length === 0) return null;

  let counter = 0;
  const nextId = (): string => `ai-${counter++}`;
  const nodes = value.nodes.filter(isRecord).map(node => normalizeNode(node, nextId));
  if (nodes.length === 0) return null;

  const rawConnections = Array.isArray(value.connections) ? value.connections : [];
  const connections = rawConnections
    .filter(isRecord)
    .map(connection => normalizeConnection(connection, nextId));

  return { nodes, connections };
};
