import { describe, expect, it } from 'vitest';
import {
    isConlangDocument,
    parseConlangDocument,
    regenerateLexiconSection,
    verifyLexiconRoundTrip,
} from '../conlangDocImporter';
import { parseFileContent } from '../parser';

const MINI_QUAVANOL = [
    'QUAVANOL: Lenguaje de prueba.',
    '',
    '====================',
    'IV SUSTANTIVOS Y DECLINACIÓN',
    '====================',
    '',
    '    A. CASOS PRINCIPALES',
    '      * NOMINATIVO (sujeto):',
    '        - Singular: Sin sufijo.',
    '        - Plural: La vocal final cambia.',
    '      * DATIVO (para):',
    '        - Singular: -[a]la',
    '        - Plural: -[a]lu',
    '',
    '=============',
    'V PRONOMBRES',
    '=============',
    '',
    'NOMINATIVO (sujeto)',
    'Singular:',
    '  1ª persona: "en" (yo)',
    '  3ª persona (masculino): "er" (él)',
    'Plural:',
    '  3ª persona: "ren" (ellos)',
    '',
    'ACUSATIVO (objeto directo)',
    'Singular:',
    '  1ª persona: "ren" (me)',
    '',
    '==============',
    'XIX LEXICO',
    '==============',
    '',
    'aevin (sustantivo): amigo',
    'more (sustantivo): árbol',
    'vil- (verbo): cantar',
    'aevin (sustantivo): amigo',
    'esta línea no sigue el patrón',
    'lafa (sustantivo): hoja',
].join('\n');

describe('conlangDocImporter', () => {
    it('detecta un documento de conlang y rechaza prosa suelta', () => {
        expect(isConlangDocument(MINI_QUAVANOL)).toBe(true);
        expect(isConlangDocument('Esto es un párrafo cualquiera sin léxico.')).toBe(false);
        expect(isConlangDocument('')).toBe(false);
    });

    it('extrae secciones, casos, pronombres y léxico con línea de origen', () => {
        const doc = parseConlangDocument(MINI_QUAVANOL);
        expect(doc.sections.map(s => s.numeral)).toEqual(['IV', 'V', 'XIX']);
        expect(doc.cases).toHaveLength(2);
        expect(doc.cases[1]).toMatchObject({ nombre: 'DATIVO', singular: '-[a]la', plural: '-[a]lu' });
        expect(doc.pronouns).toHaveLength(4);
        expect(doc.lexicon).toHaveLength(5);
        expect(doc.lexicon[0]).toMatchObject({ forma: 'aevin', categoria: 'sustantivo', significado: 'amigo' });
        expect(doc.lexicon[0].line).toBeGreaterThan(1);
    });

    it('la ida y vuelta regenera el léxico idéntico, línea a línea', () => {
        const doc = parseConlangDocument(MINI_QUAVANOL);
        expect(verifyLexiconRoundTrip(MINI_QUAVANOL, doc)).toBe(true);
        const regenerated = regenerateLexiconSection(doc.lexicon);
        expect(regenerated.split('\n')).toContain('vil- (verbo): cantar');
        // Re-importar lo regenerado produce las mismas entradas.
        const reparsed = parseConlangDocument(`XIX LEXICO\n\n${regenerated}`);
        expect(reparsed.lexicon.map(e => e.forma)).toEqual(doc.lexicon.map(e => e.forma));
    });

    it('reporta inconsistencias como preguntas, sin corregir ninguna forma', () => {
        const doc = parseConlangDocument(MINI_QUAVANOL);
        const kinds = doc.inconsistencies.map(i => i.kind);
        expect(kinds).toContain('lexico-duplicado');
        expect(kinds).toContain('colision-pronominal');
        expect(kinds).toContain('linea-sin-parsear');
        const collision = doc.inconsistencies.find(i => i.kind === 'colision-pronominal');
        expect(collision?.detail).toContain('ren');
        // Ninguna forma fue reescrita: el duplicado sigue presente dos veces.
        expect(doc.lexicon.filter(e => e.forma === 'aevin')).toHaveLength(2);
    });

    it('acepta el formato flecha con categorías por subencabezado y tablas de casos/pronombres', () => {
        const docText = [
            'III. SUSTANTIVOS Y CASOS',
            '',
            '| Caso | Función | Singular | Plural |',
            '|---|---|---|---|',
            '| Nominativo | Sujeto | -∅ | -[u]z |',
            '| Acusativo | Objeto directo | -[a]r | -[u]rz |',
            '',
            'V. PRONOMBRES PERSONALES',
            '',
            '| Caso | 1ª Sg (yo) | 2ª Sg (tú) |',
            '|---|---|---|',
            '| Nominativo | fo | tw |',
            '| Acusativo | for | twr |',
            '',
            'XVI. VOCABULARIO ESENCIAL',
            '',
            '--- Sustantivos ---',
            '',
            'fuego → trak',
            'agua → zum / gezaz',
            '',
            '--- Verbos ---',
            '',
            'cantar → vror-',
        ].join('\n');
        expect(isConlangDocument(docText)).toBe(true);
        const doc = parseConlangDocument(docText);
        expect(doc.cases).toHaveLength(2);
        expect(doc.cases[1]).toMatchObject({ nombre: 'Acusativo', singular: '-[a]r', plural: '-[u]rz' });
        expect(doc.pronouns).toHaveLength(4);
        expect(doc.lexicon).toHaveLength(3);
        expect(doc.lexicon[0]).toMatchObject({ forma: 'trak', categoria: 'sustantivo', significado: 'fuego', formato: 'flecha' });
        expect(doc.lexicon[2]).toMatchObject({ forma: 'vror-', categoria: 'verbo' });
        expect(verifyLexiconRoundTrip(docText, doc)).toBe(true);
    });

    it('parseFileContent enruta el documento al flujo de importación', async () => {
        const result = await parseFileContent(MINI_QUAVANOL);
        expect(result.error).toBeNull();
        expect(result.headers).toEqual(['Raíz', 'Léxema', 'Categoría', 'Significado']);
        expect(result.successfulData).toHaveLength(5);
        expect(result.successfulData[0]).toMatchObject({
            'Léxema': 'aevin',
            'Categoría': 'sustantivo',
            'Significado': 'amigo',
        });
        // El guion de raíz verbal se retira del lexema, no del dato original.
        expect(result.successfulData[2]['Léxema']).toBe('vil');
            expect(result.warnings.some(w => w.includes('Documento de conlang detectado'))).toBe(true);
            expect(result.warnings.some(w => w.includes('ren'))).toBe(true);
        });

        it('explica el error cuando hay líneas de flecha pero no sección de léxico', async () => {
            const arrows = Array.from({ length: 12 }, (_, i) => `significado${i} → forma${i}`).join('\n');
            expect(isConlangDocument(arrows)).toBe(true);
            const result = await parseFileContent(arrows);
            expect(result.successfulData).toHaveLength(0);
            expect(result.error).toMatch(/sección de léxico/i);
            expect(result.error).toMatch(/significado → forma/);
            expect(result.warnings.join('\n')).toMatch(/no contiene una sección de léxico/i);
        });
        });

describe('reglas genéricas del importador (R1, R2, R5, R9, R10)', () => {
    // Lengua de juguete inventada para estas pruebas: ninguna forma viene
    // de un archivo real.
    const DOC_JUGUETE = [
        'I FONETICA',
        '',
        'X LEXICO',
        '',
        'talan (sustantivo): casa',
        'talan (sustantivo): capitán',
        'mir (sustantivo): luz',
        'mir (verbo): mirar',
        'sol (Sustantivo): estrella',
        'sol (sustantivo): estrella',
    ].join('\n');

    it('R1/R5: misma forma con otra glosa u otra categoría NO es duplicado, es varios significados', () => {
        const doc = parseConlangDocument(DOC_JUGUETE);
        expect(doc.lexicon).toHaveLength(6);
        const varios = doc.inconsistencies.filter(i => i.kind === 'forma-varios-significados');
        expect(varios.map(i => i.detail)).toEqual([
            expect.stringContaining('«talan»'),
            expect.stringContaining('«mir»'),
        ]);
        expect(varios.every(i => i.channel === 'lengua')).toBe(true);
        expect(varios[0].detail).toMatch(/homonimia o polisemia/);
        // El único duplicado es la identidad completa repetida (sol).
        const duplicados = doc.inconsistencies.filter(i => i.kind === 'lexico-duplicado');
        expect(duplicados).toHaveLength(1);
        expect(duplicados[0].detail).toContain('estrella');
        expect(duplicados[0].detail).toContain('se repite 2 veces');
        expect(duplicados[0].lines).toHaveLength(2);
    });

    it('R9: la categoría se compara sin distinción de mayúsculas al juzgar identidad', () => {
        const doc = parseConlangDocument(DOC_JUGUETE);
        const duplicado = doc.inconsistencies.find(i => i.kind === 'lexico-duplicado');
        // «Sustantivo» y «sustantivo» son la misma etiqueta: por eso sol
        // cuenta como duplicado exacto y no como «varios significados».
        expect(duplicado).toBeDefined();
        const variosSol = doc.inconsistencies.some(
            i => i.kind === 'forma-varios-significados' && i.detail.includes('«sol»'),
        );
        expect(variosSol).toBe(false);
    });

    const DOC_JERARQUIA = [
        'IV CASOS',
        '',
        'V PRONOMBRES',
        '',
        'V PRONOMBRES POR CASO',
        '',
        'X LEXICO',
        '',
        'una (sustantivo): uno',
        'dua (sustantivo): dos',
        'tra (sustantivo): tres',
    ].join('\n');

    it('R10: encabezado + sub-bloque con el mismo numeral es UNA sección, y el colapso va al canal del importador', () => {
        const doc = parseConlangDocument(DOC_JERARQUIA);
        expect(doc.sections.map(s => s.numeral)).toEqual(['IV', 'V', 'X']);
        expect(doc.inconsistencies.some(i => i.kind === 'seccion-repetida')).toBe(false);
        const artefacto = doc.inconsistencies.find(i => i.kind === 'artefacto-importador');
        expect(artefacto).toBeDefined();
        expect(artefacto?.channel).toBe('importador');
        expect(artefacto?.detail).toContain('PRONOMBRES POR CASO');
    });

    it('R2: el artefacto del importador se presenta rotulado aparte en los avisos, nunca como pregunta sobre la lengua', async () => {
        const result = await parseFileContent(DOC_JERARQUIA);
        expect(result.error).toBeNull();
        const nota = result.warnings.find(w => w.includes('Nota del importador'));
        expect(nota).toBeDefined();
        expect(nota).toMatch(/no es un dato de tu lengua/);
        expect(result.warnings.join('\n')).not.toMatch(/numeral de sección V se repite/);
    });

    it('una sección repetida de verdad (títulos distintos) sí se reporta, por el canal del documento', () => {
        const docText = [
            'III FONETICA',
            '',
            'III MORFOLOGIA',
            '',
            'X LEXICO',
            '',
            'una (sustantivo): uno',
        ].join('\n');
        const doc = parseConlangDocument(docText);
        expect(doc.sections.map(s => s.numeral)).toEqual(['III', 'III', 'X']);
        const repetida = doc.inconsistencies.find(i => i.kind === 'seccion-repetida');
        expect(repetida).toBeDefined();
        expect(repetida?.channel).toBe('documento');
    });

    it('R10: si la numeración retrocede, es nota del documento, no inconsistencia de la lengua', () => {
        const docText = [
            'VIII VERBOS',
            '',
            'XIX NOMBRAMIENTOS',
            '',
            'X SINTAXIS',
        ].join('\n');
        const doc = parseConlangDocument(docText);
        const nota = doc.inconsistencies.find(i => i.kind === 'seccion-numeracion');
        expect(nota).toBeDefined();
        expect(nota?.channel).toBe('documento');
        expect(nota?.detail).toContain('XIX');
        expect(nota?.detail).toContain('X «SINTAXIS»');
    });

    it('R2: todo hallazgo lleva uno de los tres canales, sin mezclar', () => {
        for (const text of [DOC_JUGUETE, DOC_JERARQUIA, MINI_QUAVANOL]) {
            const doc = parseConlangDocument(text);
            for (const inc of doc.inconsistencies) {
                expect(['lengua', 'documento', 'importador']).toContain(inc.channel);
            }
        }
        const doc = parseConlangDocument(DOC_JUGUETE);
        const canales = new Set(doc.inconsistencies.map(i => i.channel));
        expect(canales.has('lengua')).toBe(true);
    });
});
