import { LexiconEntry, GenerativeProfile, NeographyProfile, InflectionProfile, LexiconData, GrammarManifest } from '../types';
import { CorpusEntry } from '../types';

export type LoxarCanvasState = {
  nodes: unknown[];
  edges: unknown[];
};

export type LoxarProject = {
  version: string;
  conlangName: string;
  mainLanguage: string;
  updatedAt: string;
  lexicons: Record<string, LexiconData>;
  grammar?: GrammarManifest | null;
  generativeProfile?: GenerativeProfile | null;
  neographyProfile?: NeographyProfile | null;
  inflectionProfile?: InflectionProfile | null;
  corpus?: CorpusEntry[];
  customFunctions?: string[];
  settings?: {
    themeId?: string;
    soundsEnabled?: boolean;
    autoBackupEnabled?: boolean;
    autoBackupMinutes?: number;
  };
  session?: {
    activeTab?: string;
    activeProfile?: string | null;
    tourCompleted?: boolean;
  };
  canvas?: LoxarCanvasState;
};

export const LOXAR_PROJECT_VERSION = '0.1.0';

export const createEmptyProject = (conlangName = 'Léxico sin nombre', mainLanguage = 'Español'): LoxarProject => ({
  version: LOXAR_PROJECT_VERSION,
  conlangName,
  mainLanguage,
  updatedAt: new Date().toISOString(),
  lexicons: {},
  grammar: null,
  generativeProfile: null,
  neographyProfile: null,
  inflectionProfile: null,
  corpus: [],
  customFunctions: [],
  settings: {},
  session: {},
});

export const projectToJson = (project: LoxarProject): string => JSON.stringify(project, null, 2);
/**
 * Frontera de confianza para archivos `.loxar`: `projectFromJson` es sólo
 * `JSON.parse`, así que cualquier JSON (incluso `{}`) pasaba como proyecto y
 * la app anunciaba "abierto" sin haber cargado nada.
 */
export const isLoxarProject = (value: unknown): value is LoxarProject => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const project = value as Record<string, unknown>;
    return typeof project.conlangName === 'string'
        && !!project.lexicons
        && typeof project.lexicons === 'object'
        && !Array.isArray(project.lexicons);
};

export const projectFromJson = (raw: string): LoxarProject | null => {
  try {
    return JSON.parse(raw) as LoxarProject;
  } catch {
    return null;
  }
};
