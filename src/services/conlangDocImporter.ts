/**
 * Importador de documentos de conlang en texto plano (txt/md).
 *
 * Lee un documento de lengua escrito por una persona (secciones numeradas,
 * tablas de casos y pronombres, y una sección de léxico con líneas
 * `forma (categoría): significado`) y lo convierte en datos estructurados
 * con la línea de origen de cada dato. Sin IA: solo reglas deterministas.
 *
 * Reglas duras del importador:
 * - Nunca corrige ni descarta en silencio: lo que no cuadra se reporta
 *   para que la persona confirme, edite o anule.
 * - Los hallazgos se reportan en tres canales nunca mezclados (R2):
 *   datos de la lengua, formato del documento y artefactos del propio
 *   importador. Un artefacto del importador jamás se presenta como
 *   pregunta sobre la lengua de la persona.
 * - Una forma repetida solo es duplicado si coincide en forma, categoría
 *   y significado (R1); si no, es homonimia/polisemia y se dice así.
 * - La ida y vuelta es criterio de aceptación: el léxico regenerado desde
 *   los datos debe ser idéntico a las líneas originales del documento.
 */

export interface ConlangSection {
    /** Numeral tal como aparece en el documento (p. ej. "XIX"). */
    numeral: string;
    title: string;
    /** Línea (1-based) donde empieza la sección. */
    line: number;
}

export interface ConlangLexiconEntry {
    forma: string;
    categoria: string;
    significado: string;
    /** Línea (1-based) de origen en el documento. */
    line: number;
    /** Formato de la línea original, para regenerarla idéntica. */
    formato: 'parentesis' | 'flecha';
}

export interface ConlangCase {
    nombre: string;
    glosa: string;
    singular: string;
    plural: string;
    line: number;
}

export interface ConlangPronoun {
    caso: string;
    persona: string;
    forma: string;
    glosa: string;
    line: number;
}

export type ConlangInconsistencyKind =
    | 'lexico-duplicado'
    | 'forma-varios-significados'
    | 'colision-pronominal'
    | 'linea-sin-parsear'
    | 'seccion-repetida'
    | 'seccion-numeracion'
    | 'artefacto-importador';

/**
 * Canal de reporte (R2): de dónde sale el hallazgo, nunca mezclados.
 * - 'lengua': datos de la lengua misma (homonimia, polisemia, sincretismo).
 *   Se registran como preguntas para la persona; no son errores.
 * - 'documento': formato del documento (líneas fuera de patrón, numeración
 *   de secciones). Notas sobre el papel, no sobre la lengua.
 * - 'importador': artefactos del propio importador (p. ej. un sub-bloque
 *   que el segmentador contó como sección). Jamás se presentan a la
 *   persona como preguntas sobre su lengua.
 */
export type ConlangReportChannel = 'lengua' | 'documento' | 'importador';

export interface ConlangInconsistency {
    kind: ConlangInconsistencyKind;
    channel: ConlangReportChannel;
    /** Explicación en lenguaje plano, lista para mostrar como tarjeta. */
    detail: string;
    /** Líneas del documento involucradas. */
    lines: number[];
}

export interface ConlangDocument {
    sections: ConlangSection[];
    lexicon: ConlangLexiconEntry[];
    cases: ConlangCase[];
    pronouns: ConlangPronoun[];
    inconsistencies: ConlangInconsistency[];
}

const LEXICON_LINE = /^(.+?)\s*\(([^)]+)\):\s*(.+)$/;
const ARROW_LINE = /^(.+?)\s*→\s*(.+)$/;
const SUBHEADING = /^---\s*(.+?)\s*---$/;
const CATEGORY_MAP: Record<string, string> = {
    sustantivos: 'sustantivo',
    'sustantivos varios': 'sustantivo',
    adjetivos: 'adjetivo',
    verbos: 'verbo',
    adverbios: 'adverbio',
    pronombres: 'pronombre',
    preposiciones: 'preposición',
    conjunciones: 'conjunción',
};
const SECTION_HEADING = /^([IVXLCDM]{1,6})\b[\s.-]+([A-ZÁÉÍÓÚÑ][^\n]*)$/;
const CASE_HEADING = /^\*\s*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ 0-9]*?)\s*\(([^)]+)\):\s*$/;
const SINGULAR_LINE = /^- Singular:\s*(.+)$/;
const PLURAL_LINE = /^- Plural:\s*(.+)$/;
const PRONOUN_LINE = /^(\dª persona(?: \([^)]+\))?):\s*"([^"]+)"\s*\(([^)]*)\)/;
const PRONOUN_CASE_HEADING = /^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ 0-9]*(\([^)]+\))?\s*$/;

/** Una línea de léxico: `forma (categoría): significado` o `significado → forma`. */
export function isLexiconLine(line: string): boolean {
    const trimmed = line.trim();
    return LEXICON_LINE.test(trimmed) || ARROW_LINE.test(trimmed);
}

/**
 * Detecta si un texto es un documento de conlang importable: trae una
 * sección de léxico o suficientes líneas de léxico como para no ser un CSV
 * ni prosa suelta.
 */
export function isConlangDocument(text: string): boolean {
    const lines = text.split(/\r?\n/);
    let lexiconLines = 0;
    let hasLexiconSection = false;
    for (const raw of lines) {
        const line = raw.trim();
        if (/LEXICO|LÉXICO|VOCABULARIO/i.test(line) && SECTION_HEADING.test(line)) {
            hasLexiconSection = true;
        }
        if (isLexiconLine(line)) lexiconLines += 1;
        if (lexiconLines >= 10) return true;
    }
    return hasLexiconSection && lexiconLines >= 3;
}

function romanValue(numeral: string): number {
    const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let total = 0;
    for (let i = 0; i < numeral.length; i += 1) {
        const cur = values[numeral[i]] ?? 0;
        const next = values[numeral[i + 1]] ?? 0;
        total += cur < next ? -cur : cur;
    }
    return total;
}

function parseSections(lines: string[]): { sections: ConlangSection[]; artefacts: ConlangInconsistency[] } {
    const raw: ConlangSection[] = [];
    lines.forEach((lineRaw, idx) => {
        const line = lineRaw.trim();
        const m = SECTION_HEADING.exec(line);
        if (m && line.length <= 80) {
            raw.push({ numeral: m[1], title: m[2].trim(), line: idx + 1 });
        }
    });
    // R10 (jerarquía de encabezados): un encabezado con el mismo numeral que
    // la sección inmediatamente anterior y cuyo título extiende el de ella
    // («V PRONOMBRES» → «V PRONOMBRES POR CASO») es un sub-bloque de esa
    // sección, no una sección repetida. Contarlo dos veces era un artefacto
    // del importador: se colapsa y se reporta por el canal 'importador',
    // nunca como pregunta sobre la lengua.
    const sections: ConlangSection[] = [];
    const artefacts: ConlangInconsistency[] = [];
    for (const s of raw) {
        const prev = sections[sections.length - 1];
        if (prev && s.numeral === prev.numeral && s.title.startsWith(prev.title)) {
            artefacts.push({
                kind: 'artefacto-importador',
                channel: 'importador',
                detail: `«${s.numeral} ${s.title}» (línea ${s.line}) es un sub-bloque de la sección ${prev.numeral} «${prev.title}»; el importador lo cuenta dentro de ella, no como sección aparte.`,
                lines: [prev.line, s.line],
            });
            continue;
        }
        sections.push(s);
    }
    return { sections, artefacts };
}

function findLexiconRange(lines: string[], sections: ConlangSection[]): { start: number; end: number } | null {
    const lexSection = sections.find(s => /LEXICO|LÉXICO|VOCABULARIO/i.test(s.title));
    if (!lexSection) return null;
    const next = sections.find(s => s.line > lexSection.line);
    return { start: lexSection.line, end: next ? next.line - 1 : lines.length };
}

function parseLexicon(
    lines: string[],
    range: { start: number; end: number } | null,
): { entries: ConlangLexiconEntry[]; unparsed: number[] } {
    const entries: ConlangLexiconEntry[] = [];
    const unparsed: number[] = [];
    const from = range ? range.start : 0;
    const to = range ? range.end : lines.length;
    let currentCategory = '';
    for (let i = from; i < to; i += 1) {
        const line = lines[i].trim();
        if (!line || /^=+$/.test(line) || /^-+$/.test(line)) continue;
        const sub = SUBHEADING.exec(line);
        if (sub) {
            const key = sub[1].trim().toLowerCase();
            currentCategory = CATEGORY_MAP[key] ?? key;
            continue;
        }
        const m = LEXICON_LINE.exec(line);
        if (m) {
            entries.push({
                forma: m[1].trim(),
                categoria: m[2].trim(),
                significado: m[3].trim(),
                line: i + 1,
                formato: 'parentesis',
            });
            continue;
        }
        const arrow = ARROW_LINE.exec(line);
        if (arrow && range) {
            entries.push({
                forma: arrow[2].trim(),
                categoria: currentCategory,
                significado: arrow[1].trim(),
                line: i + 1,
                formato: 'flecha',
            });
        } else if (range) {
            unparsed.push(i + 1);
        }
    }
    return { entries, unparsed };
}

/** Celdas de una fila de tabla markdown `| a | b |`, o null si no es fila. */
function tableCells(line: string): string[] | null {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null;
    const cells = trimmed.slice(1, -1).split('|').map(c => c.trim());
    if (cells.every(c => /^:?-+:?$/.test(c))) return null; // separador
    return cells;
}

function parseCaseTables(lines: string[]): ConlangCase[] {
    const cases: ConlangCase[] = [];
    for (let i = 0; i < lines.length; i += 1) {
        const header = tableCells(lines[i]);
        if (!header || header[0].toLowerCase() !== 'caso') continue;
        const lower = header.map(h => h.toLowerCase());
        const sgIdx = lower.indexOf('singular');
        const plIdx = lower.indexOf('plural');
        const prepIdx = lower.indexOf('preposición');
        const fnIdx = lower.indexOf('función');
        if (sgIdx < 0 && prepIdx < 0) continue;
        for (let j = i + 1; j < lines.length; j += 1) {
            const row = tableCells(lines[j]);
            if (!row) {
                if (/^-+$/.test(lines[j].trim().replace(/\|/g, ''))) continue;
                break;
            }
            if (row.length !== header.length) break;
            if (prepIdx >= 0) {
                cases.push({
                    nombre: row[0],
                    glosa: fnIdx >= 0 ? row[fnIdx] : '',
                    singular: row[prepIdx],
                    plural: '',
                    line: j + 1,
                });
            } else if (row[sgIdx].startsWith('-') || /sin sufijo/i.test(row[sgIdx])) {
                // Tabla de sufijos de caso; las tablas de declinación con
                // formas completas son ejemplos y no se cuentan como casos.
                cases.push({
                    nombre: row[0],
                    glosa: fnIdx >= 0 ? row[fnIdx] : '',
                    singular: row[sgIdx],
                    plural: plIdx >= 0 ? row[plIdx] : '',
                    line: j + 1,
                });
            }
        }
    }
    return cases;
}

function parseCases(lines: string[]): ConlangCase[] {
    const cases: ConlangCase[] = [];
    for (let i = 0; i < lines.length; i += 1) {
        const m = CASE_HEADING.exec(lines[i].trim());
        if (!m) continue;
        let singular = '';
        let plural = '';
        for (let j = i + 1; j < Math.min(i + 6, lines.length); j += 1) {
            const s = SINGULAR_LINE.exec(lines[j].trim());
            const p = PLURAL_LINE.exec(lines[j].trim());
            if (s) singular = s[1].trim();
            if (p) plural = p[1].trim();
        }
        if (singular || plural) {
            cases.push({
                nombre: m[1].trim(),
                glosa: m[2].trim(),
                singular,
                plural,
                line: i + 1,
            });
        }
    }
    return [...cases, ...parseCaseTables(lines)];
}

function parsePronounTables(lines: string[]): ConlangPronoun[] {
    const pronouns: ConlangPronoun[] = [];
    let pronounCase = '';
    for (let i = 0; i < lines.length; i += 1) {
        const sub = SUBHEADING.exec(lines[i].trim());
        if (sub) {
            const m = /^pronombres de\s+(.+)$/i.exec(sub[1].trim());
            pronounCase = m ? m[1].trim() : '';
            continue;
        }
        const header = tableCells(lines[i]);
        if (!header) continue;
        const lower = header.map(h => h.toLowerCase());
        // Tabla caso × persona: | Caso | 1ª Sg (yo) | 1ª Pl | ...
        if (lower[0] === 'caso' && header.length > 2 && /ª|persona/i.test(header[1])) {
            for (let j = i + 1; j < lines.length; j += 1) {
                const row = tableCells(lines[j]);
                if (!row) {
                    if (/^-+$/.test(lines[j].trim().replace(/\|/g, ''))) continue;
                    break;
                }
                if (row.length !== header.length) break;
                for (let c = 1; c < header.length; c += 1) {
                    if (row[c]) {
                        pronouns.push({
                            caso: row[0],
                            persona: header[c],
                            forma: row[c],
                            glosa: '',
                            line: j + 1,
                        });
                    }
                }
            }
            continue;
        }
        // Tabla por caso: | Pronombre | Significado | o | Pronombre | Forma | Significado |
        if (lower[0] === 'pronombre' && pronounCase) {
            const formaIdx = lower.indexOf('forma');
            const sigIdx = lower.indexOf('significado');
            for (let j = i + 1; j < lines.length; j += 1) {
                const row = tableCells(lines[j]);
                if (!row) {
                    if (/^-+$/.test(lines[j].trim().replace(/\|/g, ''))) continue;
                    break;
                }
                if (row.length !== header.length) break;
                pronouns.push({
                    caso: pronounCase,
                    persona: sigIdx >= 0 ? row[sigIdx] : '',
                    forma: formaIdx >= 0 ? row[formaIdx] : row[0],
                    glosa: sigIdx >= 0 ? row[sigIdx] : '',
                    line: j + 1,
                });
            }
        }
    }
    return pronouns;
}

function parsePronouns(lines: string[]): ConlangPronoun[] {
    const pronouns: ConlangPronoun[] = [];
    let currentCase = '';
    lines.forEach((raw, idx) => {
        const line = raw.trim();
        if (PRONOUN_CASE_HEADING.test(line) && line.length >= 4 && !line.startsWith('-')) {
            currentCase = line.replace(/\s*\([^)]+\)\s*$/, '').trim();
        }
        const m = PRONOUN_LINE.exec(line);
        if (m && currentCase) {
            pronouns.push({
                caso: currentCase,
                persona: m[1].trim(),
                forma: m[2].trim(),
                glosa: m[3].trim(),
                line: idx + 1,
            });
        }
    });
    return [...pronouns, ...parsePronounTables(lines)];
}

function buildInconsistencies(
    sections: ConlangSection[],
    lexicon: ConlangLexiconEntry[],
    pronouns: ConlangPronoun[],
    unparsedLines: number[],
): ConlangInconsistency[] {
    const out: ConlangInconsistency[] = [];

    // R1 + R5 + R9: la identidad de una entrada es forma + categoría +
    // significado, con las etiquetas comparadas sin distinción de
    // mayúsculas. Solo la repetición de la identidad completa es un
    // duplicado; la misma forma con otro significado u otra categoría es
    // homonimia/polisemia o conversión, y se reporta como lo que es.
    const identityOf = (e: ConlangLexiconEntry) =>
        `${e.forma.trim().toLowerCase()}|${e.categoria.trim().toLowerCase()}|${e.significado.trim().toLowerCase()}`;
    const byForm = new Map<string, ConlangLexiconEntry[]>();
    for (const e of lexicon) {
        const key = e.forma.trim().toLowerCase();
        byForm.set(key, [...(byForm.get(key) ?? []), e]);
    }
    for (const group of byForm.values()) {
        if (group.length < 2) continue;
        const byIdentity = new Map<string, ConlangLexiconEntry[]>();
        for (const e of group) {
            byIdentity.set(identityOf(e), [...(byIdentity.get(identityOf(e)) ?? []), e]);
        }
        for (const same of byIdentity.values()) {
            if (same.length > 1) {
                const e0 = same[0];
                out.push({
                    kind: 'lexico-duplicado',
                    channel: 'lengua',
                    detail: `La entrada «${e0.forma} (${e0.categoria}): ${e0.significado}» se repite ${same.length} veces idéntica en el léxico. ¿Duplicado a limpiar o repetición intencional?`,
                    lines: same.map(e => e.line),
                });
            }
        }
        if (byIdentity.size > 1) {
            const first = group[0];
            const senses = group
                .map(e => `«${e.significado}» (${e.categoria}, línea ${e.line})`)
                .join('; ');
            out.push({
                kind: 'forma-varios-significados',
                channel: 'lengua',
                detail: `La forma «${first.forma}» tiene varios significados o funciones: ${senses}. Se registran todas sus apariciones; puede ser homonimia o polisemia de la lengua, no un error.`,
                lines: group.map(e => e.line),
            });
        }
    }

    const byPronoun = new Map<string, ConlangPronoun[]>();
    for (const p of pronouns) {
        byPronoun.set(p.forma, [...(byPronoun.get(p.forma) ?? []), p]);
    }
    for (const [forma, group] of byPronoun) {
        const distinct = new Set(group.map(p => `${p.caso}|${p.persona}`));
        if (distinct.size > 1) {
            const uses = group.map(p => `${p.caso} ${p.persona}`).join(', ');
            out.push({
                kind: 'colision-pronominal',
                channel: 'lengua',
                detail: `La forma pronominal «${forma}» aparece en más de una celda de la tabla: ${uses}. Puede ser sincretismo sistemático de la lengua; se registran todas las celdas, sin tocar ninguna.`,
                lines: group.map(p => p.line),
            });
        }
    }

    for (const line of unparsedLines) {
        out.push({
            kind: 'linea-sin-parsear',
            channel: 'documento',
            detail: `La línea ${line} está en la sección de léxico pero no sigue el patrón «forma (categoría): significado». Es un tema de formato del documento; la línea queda listada, no descartada.`,
            lines: [line],
        });
    }

    const byNumeral = new Map<string, ConlangSection[]>();
    for (const s of sections) {
        byNumeral.set(s.numeral, [...(byNumeral.get(s.numeral) ?? []), s]);
    }
    for (const [numeral, group] of byNumeral) {
        if (group.length > 1) {
            out.push({
                kind: 'seccion-repetida',
                channel: 'documento',
                detail: `El numeral de sección ${numeral} se repite (${group.map(s => s.title).join(' / ')}). Es una nota sobre el documento; se conserva el orden original.`,
                lines: group.map(s => s.line),
            });
        }
    }

    // R10 (secuencia): si la numeración retrocede (VIII → XIX → X), es una
    // nota sobre el documento, no una inconsistencia de la lengua.
    for (let i = 1; i < sections.length; i += 1) {
        const prev = sections[i - 1];
        const cur = sections[i];
        if (romanValue(cur.numeral) < romanValue(prev.numeral)) {
            out.push({
                kind: 'seccion-numeracion',
                channel: 'documento',
                detail: `La numeración de secciones retrocede de ${prev.numeral} «${prev.title}» a ${cur.numeral} «${cur.title}». Nota sobre el documento; el orden original se conserva.`,
                lines: [prev.line, cur.line],
            });
        }
    }

    return out;
}

/** Parsea un documento de conlang completo (txt/md) a datos estructurados. */
export function parseConlangDocument(text: string): ConlangDocument {
    const lines = text.split(/\r?\n/);
    const { sections, artefacts } = parseSections(lines);
    const range = findLexiconRange(lines, sections);
    const { entries, unparsed } = parseLexicon(lines, range);
    const cases = parseCases(lines);
    const pronouns = parsePronouns(lines);
    return {
        sections,
        lexicon: entries,
        cases,
        pronouns,
        inconsistencies: [...buildInconsistencies(sections, entries, pronouns, unparsed), ...artefacts],
    };
}

/**
 * Regenera la sección de léxico desde los datos, en el formato original
 * `forma (categoría): significado`, una entrada por línea y en el orden
 * del documento. Es la mitad «vuelta» de la ida y vuelta.
 */
export function regenerateLexiconSection(entries: ConlangLexiconEntry[]): string {
    return entries
        .map(e => (e.formato === 'flecha'
            ? `${e.significado} → ${e.forma}`
            : `${e.forma} (${e.categoria}): ${e.significado}`))
        .join('\n');
}

/**
 * Verifica la ida y vuelta del léxico: regenera las líneas desde los datos
 * y las compara con las líneas originales del documento, en orden.
 */
export function verifyLexiconRoundTrip(text: string, doc: ConlangDocument): boolean {
    const lines = text.split(/\r?\n/);
    const original = doc.lexicon.map(e => lines[e.line - 1]?.trim());
    const regenerated = regenerateLexiconSection(doc.lexicon).split('\n');
    if (original.length !== regenerated.length) return false;
    return original.every((line, i) => line === regenerated[i]);
}
