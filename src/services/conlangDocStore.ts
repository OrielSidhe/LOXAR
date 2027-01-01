/**
 * Datos editables del documento de conlang importado (Fase 2 del importador).
 *
 * Hasta la Fase 1, importar un documento guardaba el léxico pero los casos
 * y pronombres solo se contaban en un aviso, y las inconsistencias vivían
 * únicamente en ese aviso: al cerrar la importación se perdían. Esta capa
 * convierte casos, pronombres e inconsistencias en entidades persistidas
 * del proyecto, editables desde la UI, con estas reglas duras:
 *
 * - Nada se corrige en silencio: una reimportación nunca pisa las ediciones
 *   de la persona; solo agrega lo nuevo y refresca la línea de origen.
 * - Nada se borra en silencio: lo que ya no viene en el documento se queda.
 * - Las inconsistencias son preguntas con estado (pendiente/revisada) y
 *   sobreviven a la importación para revisarse después, con su contexto.
 * - El modelo es genérico: ninguna regla depende de una lengua concreta,
 *   solo de la forma de los datos (encabezado, tabla de sufijos, tabla de
 *   preposiciones, líneas o tablas de pronombres).
 */

import {
    parseConlangDocument,
    type ConlangCase,
    type ConlangDocument,
    type ConlangInconsistency,
    type ConlangInconsistencyKind,
    type ConlangPronoun,
} from './conlangDocImporter';

export interface StoredConlangCase extends ConlangCase {
    id: string;
}

export interface StoredConlangPronoun extends ConlangPronoun {
    id: string;
}

export type ConlangInconsistencyStatus = 'pendiente' | 'revisada';

export interface StoredConlangInconsistency extends ConlangInconsistency {
    id: string;
    status: ConlangInconsistencyStatus;
}

export interface ConlangDocData {
    cases: StoredConlangCase[];
    pronouns: StoredConlangPronoun[];
    inconsistencies: StoredConlangInconsistency[];
    /** Nombre del archivo importado, si se conoce. */
    sourceName?: string;
    /** Marca ISO de la última importación/reconciliación. */
    importedAt?: string;
}

export const emptyConlangDocData = (): ConlangDocData => ({
    cases: [],
    pronouns: [],
    inconsistencies: [],
});

const slug = (value: string): string =>
    value.trim().toLowerCase().replace(/\s+/g, ' ');

/** Ids deterministas por clave natural, con sufijo de ocurrencia si se repite. */
function withIds<T>(items: T[], keyOf: (item: T) => string, prefix: string): (T & { id: string })[] {
    const seen = new Map<string, number>();
    return items.map(item => {
        const key = keyOf(item);
        const n = (seen.get(key) ?? 0) + 1;
        seen.set(key, n);
        return { ...item, id: n === 1 ? `${prefix}:${key}` : `${prefix}:${key}#${n}` };
    });
}

export const caseIdOf = (c: ConlangCase): string => `caso:${slug(c.nombre)}`;
export const pronounIdOf = (p: ConlangPronoun): string =>
    `pron:${slug(p.caso)}|${slug(p.persona)}|${slug(p.forma)}`;
export const inconsistencyKeyOf = (i: ConlangInconsistency): string =>
    `${i.kind}|${i.lines.join(',')}|${i.detail}`;

/** Convierte el documento parseado en entidades persistibles. */
export function conlangDocDataFromDocument(doc: ConlangDocument, sourceName?: string): ConlangDocData {
    return {
        cases: withIds(doc.cases, c => slug(c.nombre), 'caso'),
        pronouns: withIds(doc.pronouns, p => `${slug(p.caso)}|${slug(p.persona)}|${slug(p.forma)}`, 'pron'),
        inconsistencies: withIds(
            doc.inconsistencies,
            i => inconsistencyKeyOf(i),
            'inc',
        ).map(i => ({ ...i, status: 'pendiente' as ConlangInconsistencyStatus })),
        sourceName,
        importedAt: new Date().toISOString(),
    };
}

export interface ReconcileSummary {
    data: ConlangDocData;
    addedCases: number;
    addedPronouns: number;
    addedInconsistencies: number;
}

/**
 * Fusiona una importación nueva contra lo ya guardado SIN pisar ediciones:
 * - Entidad que coincide (por id, o por línea de origen si fue renombrada):
 *   conserva los valores guardados y solo refresca `line`.
 * - Entidad nueva en el documento: se agrega.
 * - Entidad guardada que ya no viene en el documento: se conserva.
 * - Inconsistencia que coincide: conserva su estado (pendiente/revisada).
 */
export function reconcileConlangDocData(
    existing: ConlangDocData | undefined,
    incoming: ConlangDocData,
): ReconcileSummary {
    const base = existing ?? emptyConlangDocData();

    const incomingCaseById = new Map(incoming.cases.map(c => [c.id, c]));
    const matchedCaseIds = new Set<string>();
    const cases = base.cases.map(stored => {
        const byId = incomingCaseById.get(stored.id);
        const byLine = byId
            ? undefined
            : incoming.cases.find(c => !matchedCaseIds.has(c.id) && c.line === stored.line);
        const match = byId ?? byLine;
        if (match) {
            matchedCaseIds.add(match.id);
            return { ...stored, line: match.line };
        }
        return stored;
    });
    // Los ya presentes conservan sus valores; los nuevos se agregan en orden del documento.
    const addedCases = incoming.cases.filter(c => !matchedCaseIds.has(c.id) && !cases.some(s => s.id === c.id));

    const incomingPronById = new Map(incoming.pronouns.map(p => [p.id, p]));
    const matchedPronIds = new Set<string>();
    const pronouns = base.pronouns.map(stored => {
        let match = incomingPronById.get(stored.id);
        if (!match) {
            match = incoming.pronouns.find(p =>
                !matchedPronIds.has(p.id) && p.line === stored.line
                && (slug(p.persona) === slug(stored.persona) || slug(p.forma) === slug(stored.forma)));
        }
        if (match) {
            matchedPronIds.add(match.id);
            return { ...stored, line: match.line };
        }
        return stored;
    });
    const addedPronouns = incoming.pronouns.filter(p => !matchedPronIds.has(p.id) && !pronouns.some(s => s.id === p.id));

    const incomingIncByKey = new Map(incoming.inconsistencies.map(i => [inconsistencyKeyOf(i), i]));
    const matchedIncKeys = new Set<string>();
    const inconsistencies = base.inconsistencies.map(stored => {
        const match = incomingIncByKey.get(inconsistencyKeyOf(stored));
        if (match) matchedIncKeys.add(inconsistencyKeyOf(match));
        return stored;
    });
    const addedInconsistencies = incoming.inconsistencies.filter(i => !matchedIncKeys.has(inconsistencyKeyOf(i)));

    return {
        data: {
            cases: [...cases, ...addedCases],
            pronouns: [...pronouns, ...addedPronouns],
            inconsistencies: [...inconsistencies, ...addedInconsistencies],
            sourceName: incoming.sourceName ?? base.sourceName,
            importedAt: incoming.importedAt ?? base.importedAt,
        },
        addedCases: addedCases.length,
        addedPronouns: addedPronouns.length,
        addedInconsistencies: addedInconsistencies.length,
    };
}

// ── CRUD puro (la UI trabaja sobre estas funciones) ─────────────────────────

export function updateStoredCase(
    data: ConlangDocData,
    id: string,
    updates: Partial<Pick<ConlangCase, 'nombre' | 'glosa' | 'singular' | 'plural'>>,
): ConlangDocData {
    return { ...data, cases: data.cases.map(c => (c.id === id ? { ...c, ...updates } : c)) };
}

export function deleteStoredCase(data: ConlangDocData, id: string): ConlangDocData {
    return { ...data, cases: data.cases.filter(c => c.id !== id) };
}

export function updateStoredPronoun(
    data: ConlangDocData,
    id: string,
    updates: Partial<Pick<ConlangPronoun, 'caso' | 'persona' | 'forma' | 'glosa'>>,
): ConlangDocData {
    return { ...data, pronouns: data.pronouns.map(p => (p.id === id ? { ...p, ...updates } : p)) };
}

export function deleteStoredPronoun(data: ConlangDocData, id: string): ConlangDocData {
    return { ...data, pronouns: data.pronouns.filter(p => p.id !== id) };
}

export function setInconsistencyStatus(
    data: ConlangDocData,
    id: string,
    status: ConlangInconsistencyStatus,
): ConlangDocData {
    return {
        ...data,
        inconsistencies: data.inconsistencies.map(i => (i.id === id ? { ...i, status } : i)),
    };
}

export function deleteStoredInconsistency(data: ConlangDocData, id: string): ConlangDocData {
    return { ...data, inconsistencies: data.inconsistencies.filter(i => i.id !== id) };
}

// ── Validación de frontera para datos persistidos ───────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Sanea un `conlangDoc` leído de disco: conserva solo entidades con la forma
 * esperada y descarta el campo entero si no es un objeto reconocible. Así un
 * backup viejo (sin el campo) o corrupto nunca rompe la carga del proyecto.
 */
export function normalizeConlangDocData(value: unknown): ConlangDocData | undefined {
    if (!isRecord(value)) return undefined;
    const casesRaw = Array.isArray(value.cases) ? value.cases : [];
    const pronounsRaw = Array.isArray(value.pronouns) ? value.pronouns : [];
    const incRaw = Array.isArray(value.inconsistencies) ? value.inconsistencies : [];
    const cases: StoredConlangCase[] = casesRaw.filter(isRecord).map((c, idx) => ({
        id: str(c.id) || `caso:${slug(str(c.nombre)) || idx}`,
        nombre: str(c.nombre),
        glosa: str(c.glosa),
        singular: str(c.singular),
        plural: str(c.plural),
        line: num(c.line),
    }));
    const pronouns: StoredConlangPronoun[] = pronounsRaw.filter(isRecord).map((p, idx) => ({
        id: str(p.id) || `pron:${idx}`,
        caso: str(p.caso),
        persona: str(p.persona),
        forma: str(p.forma),
        glosa: str(p.glosa),
        line: num(p.line),
    }));
    const kinds: ConlangInconsistencyKind[] = ['lexico-duplicado', 'colision-pronominal', 'linea-sin-parsear', 'seccion-repetida'];
    const inconsistencies: StoredConlangInconsistency[] = incRaw.filter(isRecord).map((i, idx) => ({
        id: str(i.id) || `inc:${idx}`,
        kind: kinds.includes(i.kind as ConlangInconsistencyKind) ? (i.kind as ConlangInconsistencyKind) : 'linea-sin-parsear',
        detail: str(i.detail),
        lines: Array.isArray(i.lines) ? i.lines.filter((n): n is number => typeof n === 'number') : [],
        status: i.status === 'revisada' ? 'revisada' : 'pendiente',
    }));
    return {
        cases,
        pronouns,
        inconsistencies,
        sourceName: typeof value.sourceName === 'string' ? value.sourceName : undefined,
        importedAt: typeof value.importedAt === 'string' ? value.importedAt : undefined,
    };
}

// ── Regeneración (ida y vuelta de casos y pronombres) ───────────────────────

const ALL_CAPS_NAME = /^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ 0-9]*$/;

/**
 * Regenera la sección de casos en un formato que el importador vuelve a
 * leer con los mismos valores. La forma se elige por la forma de los datos,
 * no por la lengua: encabezados si los nombres son siglas en mayúsculas,
 * tabla de preposiciones si ningún caso tiene plural, y tabla de sufijos
 * en el resto de los casos.
 */
export function regenerateCasesSection(cases: ConlangCase[]): string {
    if (cases.length === 0) return '';
    if (cases.every(c => ALL_CAPS_NAME.test(c.nombre.trim()))) {
        // Los bloques van separados por líneas en blanco: el lector de
        // encabezados busca Singular/Plural en las 6 líneas siguientes y
        // el bloque vecino no debe caer dentro de esa ventana.
        return cases.map(c => {
            const lines = [`* ${c.nombre} (${c.glosa}):`];
            if (c.singular) lines.push(`    - Singular: ${c.singular}`);
            if (c.plural) lines.push(`    - Plural: ${c.plural}`);
            return lines.join('\n');
        }).join('\n\n\n');
    }
    if (cases.every(c => !c.plural)) {
        const rows = cases.map(c => `| ${c.nombre} | ${c.singular} | ${c.glosa} |`);
        return ['| Caso | Preposición | Función |', '|---|---|---|', ...rows].join('\n');
    }
    const rows = cases.map(c => `| ${c.nombre} | ${c.singular} | ${c.plural} | ${c.glosa} |`);
    return ['| Caso | Singular | Plural | Función |', '|---|---|---|---|', ...rows].join('\n');
}

const LINE_PERSONA = /^\dª persona( \([^)]+\))?$/;

/**
 * Regenera la sección de pronombres en un formato reimportable con los
 * mismos valores: líneas «persona: "forma" (glosa)» bajo encabezado de caso
 * cuando todas las personas siguen ese patrón; tabla caso × persona cuando
 * ninguna trae glosa; y tabla por caso cuando persona y glosa coinciden
 * (la forma que produce ese formato al importarse).
 */
export function regeneratePronounsSection(pronouns: ConlangPronoun[]): string {
    if (pronouns.length === 0) return '';
    const byCase = new Map<string, ConlangPronoun[]>();
    for (const p of pronouns) {
        byCase.set(p.caso, [...(byCase.get(p.caso) ?? []), p]);
    }
    if (pronouns.every(p => LINE_PERSONA.test(p.persona.trim()))) {
        const blocks: string[] = [];
        for (const [caso, group] of byCase) {
            blocks.push([caso, ...group.map(p => `  ${p.persona}: "${p.forma}" (${p.glosa})`)].join('\n'));
        }
        return blocks.join('\n\n');
    }
    if (pronouns.every(p => !p.glosa)) {
        const personas: string[] = [];
        for (const p of pronouns) if (!personas.includes(p.persona)) personas.push(p.persona);
        const header = `| Caso | ${personas.join(' | ')} |`;
        const separator = `|${personas.map(() => '---').join('|')}|---|`;
        const rows: string[] = [];
        for (const [caso, group] of byCase) {
            const cells = personas.map(per => group.find(p => p.persona === per)?.forma ?? '');
            rows.push(`| ${caso} | ${cells.join(' | ')} |`);
        }
        return [header, separator, ...rows].join('\n');
    }
    if (pronouns.every(p => p.persona === p.glosa)) {
        const blocks: string[] = [];
        for (const [caso, group] of byCase) {
            blocks.push([
                `--- Pronombres de ${caso} ---`,
                '| Pronombre | Forma | Significado |',
                '|---|---|---|',
                ...group.map(p => `| ${p.persona} | ${p.forma} | ${p.glosa} |`),
            ].join('\n'));
        }
        return blocks.join('\n\n');
    }
    // Forma mixta sin formato canónico propio: tabla caso × persona
    // (conserva caso/persona/forma; la glosa por celda no tiene dónde ir).
    return regeneratePronounsSection(pronouns.map(p => ({ ...p, glosa: '' })));
}

/** Verifica la ida y vuelta de casos: regenerar y reimportar da los mismos valores. */
export function verifyCasesRoundTrip(cases: ConlangCase[]): boolean {
    const reparsed = parseConlangDocument(regenerateCasesSection(cases)).cases;
    const key = (c: ConlangCase) => `${c.nombre}|${c.glosa}|${c.singular}|${c.plural}`;
    return reparsed.length === cases.length
        && cases.every((c, i) => key(reparsed[i]) === key(c));
}

/** Verifica la ida y vuelta de pronombres (caso/persona/forma/glosa). */
export function verifyPronounsRoundTrip(pronouns: ConlangPronoun[]): boolean {
    const reparsed = parseConlangDocument(regeneratePronounsSection(pronouns)).pronouns;
    const key = (p: ConlangPronoun) => `${p.caso}|${p.persona}|${p.forma}|${p.glosa}`;
    if (reparsed.length !== pronouns.length) return false;
    const a = pronouns.map(key).sort();
    const b = reparsed.map(key).sort();
    return a.every((k, i) => k === b[i]);
}
