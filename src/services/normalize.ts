/**
 * normalize.ts
 * ----------------------------------------------------------------------------
 * SINGLE SOURCE OF TRUTH for lexicon data normalization + validation.
 *
 * WHY THIS FILE EXISTS (P1 — cierra el incidente 2969057 "No validation step
 * existed):
 *   Previously normalization was duplicated and DIVERGENT across routes:
 *     - the localStorage boot path (`getInitialState`) did its own inline
 *       normalization,
 *     - the SQLite hydrate path (`sqlStorage.loadLexicon`) applied NONE, so
 *       schema drift was never corrected on read.
 *   Now every byte that enters the app from storage (or an import) flows
 *   through `normalizeLexiconData` / `normalizeGrammarManifest` here.
 *
 * ZOD CONTRACT:
 *   Nested schemas are plain `z.object` (unknown sub-keys are STRIPPED, never
 *   rejected — so legacy data is safe). The top-level `LexiconDataSchema` is a
 *   `z.looseObject`, so unknown TOP-LEVEL keys never cause a parse failure
 *   (they are simply not carried into the canonical `LexiconData` the app uses).
 *   All known fields carry `.default(...)` so missing pieces are filled in.
 *   Parsing failures are caught at the storage boundary (loadLexicon /
 *   getInitialState) where a corrupt lexicon is skipped instead of crashing.
 * ----------------------------------------------------------------------------
 */
import { z } from 'zod';
import type {
  LexiconData,
  GrammarManifest,
  NeographyProfile,
  GenerativeProfile,
  InflectionProfile,
  LexiconEntry,
  NewLexiconEntry,
} from '../types';
import { resolveLexicalCategory, DEFAULT_CATEGORIES } from '../data/taxonomy';
import { applyMigrations, CURRENT_SCHEMA_VERSION } from './schemaMigrations';

// ── Default factories ────────────────────────────────────────────────────────
/**
 * @deprecated Usar `DEFAULT_CATEGORIES` desde `taxonomy.ts`.
 * Seed de categorías por defecto para `customFunctions`.
 * Ahora coincide exactamente con el diccionario taxonómico canónico.
 */
export const DEFAULT_FUNCTIONS = DEFAULT_CATEGORIES;

export const getDefaultProfile = (): GenerativeProfile => ({
  consonants: [], vowels: [], syllableStructures: [],
  consonantClusters: [], vowelClusters: [],
  sampleText: '', grammarNotes: '', derivationalAffixes: [],
});

export const getDefaultNeographyProfile = (): NeographyProfile => ({
  glyphs: [], characterMap: {}, writingDirection: 'ltr',
  guideLines: { baseline: 180, xHeight: 120, ascender: 60, descender: 200 },
  customCharacters: [], ligatures: {},
});

export const getDefaultInflectionProfile = (): InflectionProfile => ({ paradigms: [] });

export const getDefaultGrammarManifest = (): GrammarManifest => ({
  meta: { author: 'Unknown', version: '1.0', sourceFormat: 'json', lastUpdated: new Date().toISOString() },
  typology: { wordOrder: 'SVO', alignment: 'Nominative-Accusative', morphology: 'Isolating', headDirection: 'Head-Initial' },
  strategies: [], roles: [], notes: [],
  paradigms: [], mutationRules: [], exceptions: [],
  affixInventory: [],
  preview: { useLexiconAffixes: false },
});

// ── Zod schemas (nested defaults; never throw on legacy data) ────────────────
// Exported so the future grammar module (P3) can reuse them for validation.
/** EnchufeDef / PerfilLengua de `services/clauseEngine`, en forma Zod. */
export const EnchufeDefSchema = z.object({
  nombre: z.string(),
  glosa: z.string().default(''),
  rolBase: z.enum(['actor', 'paciente', 'calificador', 'circunstancia']),
  marcado: z.enum(['caso', 'particula', 'orden', 'fusion', 'concordancia', 'cero']),
  sufijo: z.string().optional(),
  particula: z.string().optional(),
});

export const ClauseProfileSchema = z.object({
  nombre: z.string(),
  orden: z.string().default('A V P'),
  enchufes: z.record(z.string(), EnchufeDefSchema).default({}),
});

export const GrammarManifestSchema = z.object({
  meta: z.object({
    author: z.string().default('Unknown'),
    version: z.string().default('1.0'),
    sourceFormat: z.enum(['json', 'markdown']).default('json'),
    lastUpdated: z.string().default(''),
  }).default({ author: 'Unknown', version: '1.0', sourceFormat: 'json', lastUpdated: '' }),
  phonology: z.any().optional(),
  typology: z.object({
    wordOrder: z.string().default('SVO'),
    alignment: z.string().default('Nominative-Accusative'),
    morphology: z.string().default('Isolating'),
    headDirection: z.string().default('Head-Initial'),
  }).default({ wordOrder: 'SVO', alignment: 'Nominative-Accusative', morphology: 'Isolating', headDirection: 'Head-Initial' }),
  strategies: z.array(z.any()).default([]),
  roles: z.array(z.any()).default([]),
  notes: z.array(z.string()).default([]),
  ui: z.object({ showTone: z.boolean() }).optional(),
  /** NEW: persistent AST representation of the clause, persisted per conlang */
  clauseTree: z.any().optional(),
  preview: z.object({
    useLexiconAffixes: z.boolean().default(false),
    // Entry IDs fixed by the user in the preview panel. Without these, Zod's
    // default object-stripping drops them on every reload (useLexicon -> normalizeGrammarManifest)
    // and the preview silently falls back to auto resolution.
    subjectEntryId: z.string().optional(),
    verbEntryId: z.string().optional(),
    objectEntryId: z.string().optional(),
  }).default({ useLexiconAffixes: false }),
  paradigms: z.array(z.any()).default([]),
  mutationRules: z.array(z.any()).default([]),
  exceptions: z.array(z.any()).default([]),
  affixInventory: z.array(z.any()).default([]),
  /**
   * Perfiles de cláusulas del motor de enchufes (PerfilLengua): sin esta
   * entrada, el `z.object` los despojaría al cargar y la gramática creada
   * por la persona se perdería en silencio. Opcional a propósito: un
   * manifiesto sin perfiles queda sin la clave, como antes.
   */
  clauseProfiles: z.array(ClauseProfileSchema).optional(),
});

export const GenerativeProfileSchema = z.object({
  consonants: z.array(z.string()).default([]),
  vowels: z.array(z.string()).default([]),
  syllableStructures: z.array(z.string()).default([]),
  consonantClusters: z.array(z.string()).default([]),
  vowelClusters: z.array(z.string()).default([]),
  sampleText: z.string().default(''),
  grammarNotes: z.string().default(''),
  derivationalAffixes: z.array(z.any()).default([]),
});

export const NeographyProfileSchema = z.object({
  glyphs: z.array(z.any()).default([]),
  characterMap: z.record(z.string(), z.unknown()).default({}),
  writingDirection: z.enum(['ltr', 'rtl', 'ttb']).optional(),
  guideLines: z.object({
    baseline: z.number().default(180),
    xHeight: z.number().default(120),
    ascender: z.number().default(60),
    descender: z.number().default(200),
    emSize: z.number().optional(),
  }).default({ baseline: 180, xHeight: 120, ascender: 60, descender: 200 }),
  customCharacters: z.array(z.string()).default([]),
  ligatures: z.record(z.string(), z.unknown()).default({}),
  fontFamily: z.string().optional(),
  previewFont: z.string().optional(),
});

export const InflectionProfileSchema = z.object({
  paradigms: z.array(z.any()).default([]),
  phonologicalRules: z.array(z.any()).optional(),
});

const LexiconDataSchema = z.object({
  entries: z.array(z.any()).default([]),
  profile: GenerativeProfileSchema.default(getDefaultProfile),
  // Las factories devuelven tipos canónicos con campos opcionales
  // (`guideLines?`, `preview?`), pero Zod `.default()` exige esos campos
  // presentes en la salida; el cast salva esa diferencia estructural known-good.
  neography: NeographyProfileSchema.default(getDefaultNeographyProfile as any),
  inflection: InflectionProfileSchema.default(getDefaultInflectionProfile),
  grammar: GrammarManifestSchema.default(getDefaultGrammarManifest as any),
  corpus: z.array(z.any()).default([]),
  metadata: z.looseObject({
    conlangName: z.string().optional(),
    mainLanguage: z.string().optional(),
  }).default({}),
  wordsAddedSinceSave: z.number().default(0),
  customFunctions: z.array(z.string()).default([]),
}).loose();

// ── Helpers ──────────────────────────────────────────────────────────────────
const reindexLexicon = (lexicon: NewLexiconEntry[]): LexiconEntry[] => {
  return lexicon.map((entry, index) => ({ ...entry, ID: (index + 1).toString() } as LexiconEntry));
};

/**
 * Forma tolerante de una entrada persistida: acepta las variantes históricas
 * de campo (Raíz/raiz, Léxema/lexema, Categoría/Función/Categoria/categoria,
 * Significado/significado) que esta normalización ya reconoce. Todos los
 * campos son opcionales porque los datos legacy pueden estar incompletos.
 */
type LegacyEntryInput = {
  Raíz?: string;
  raiz?: string;
  Léxema?: string | string[];
  lexema?: string | string[];
  Categoría?: string;
  Función?: string;
  Categoria?: string;
  categoria?: string;
  Significado?: string | string[];
  significado?: string | string[];
  extraData?: Record<string, unknown>;
  externalID?: string;
};

/** Normaliza un campo heredado a arreglo, conservando el comportamiento previo. */
const toLegacyStringArray = (value: string | string[] | undefined): string[] =>
  Array.isArray(value) ? value : value ? [value] : [];

const normalizeEntry = (entry: LegacyEntryInput): NewLexiconEntry => ({
  Raíz: entry.Raíz || entry.raiz || '',
  Léxema: toLegacyStringArray(entry.Léxema || entry.lexema),
  Categoría: resolveLexicalCategory(entry.Categoría || entry.Función || entry.Categoria || entry.categoria),
  Significado: toLegacyStringArray(entry.Significado || entry.significado),
  extraData: entry.extraData || {},
  externalID: entry.externalID,
});

// ── Public normalization API ─────────────────────────────────────────────────
export const normalizeGrammarManifest = (grammar?: unknown): GrammarManifest =>
  GrammarManifestSchema.parse(grammar ?? {}) as GrammarManifest;

export const normalizeLexiconData = (
  data: unknown,
  fallbackName: string,
  fallbackLanguage: string,
): LexiconData => {
  const base = LexiconDataSchema.parse(data ?? {});

  const entries = reindexLexicon(base.entries.map(normalizeEntry));

  // customFunctions = stored ones + every category actually used + defaults.
  const existingFunctions = new Set<string>(
    entries.map((e) => e.Categoría).filter(Boolean) as string[],
  );
  base.customFunctions.forEach((fn) => existingFunctions.add(fn));
  DEFAULT_FUNCTIONS.forEach((fn) => existingFunctions.add(fn));

  const result: LexiconData = {
    entries,
    profile: base.profile as GenerativeProfile,
    neography: base.neography as NeographyProfile,
    inflection: base.inflection as InflectionProfile,
    grammar: base.grammar as GrammarManifest,
    corpus: base.corpus as LexiconData['corpus'],
    metadata: {
      conlangName: base.metadata.conlangName || fallbackName,
      mainLanguage: base.metadata.mainLanguage || fallbackLanguage,
    },
    wordsAddedSinceSave: base.wordsAddedSinceSave,
    customFunctions: Array.from(existingFunctions).sort(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };

  return applyMigrations(result);
};
