import { describe, expect, it } from 'vitest';
import { parseConlangDocument } from '../conlangDocImporter';
import {
    conlangDocDataFromDocument,
    deleteStoredCase,
    deleteStoredInconsistency,
    deleteStoredPronoun,
    normalizeConlangDocData,
    reconcileConlangDocData,
    regenerateCasesSection,
    regeneratePronounsSection,
    setInconsistencyStatus,
    updateStoredCase,
    updateStoredPronoun,
    verifyCasesRoundTrip,
    verifyPronounsRoundTrip,
} from '../conlangDocStore';

const DOC_HEADINGS = [
    'IV CASOS',
    '* NOMINATIVO (sujeto):',
    '    - Singular: Sin sufijo.',
    '    - Plural: -u',
    '* DATIVO (para):',
    '    - Singular: -[a]la',
    '    - Plural: -[a]lu',
    '',
    'V PRONOMBRES',
    'NOMINATIVO',
    '  1ª persona: "en" (yo)',
    '  3ª persona (masculino): "er" (él)',
    'DATIVO',
    '  1ª persona: "lan" (a mí)',
    '',
    'XIX LEXICO',
    'aevin (sustantivo): amigo',
    'aevin (sustantivo): amigo repetido',
].join('\n');

const DOC_SUFFIX_TABLE = [
    '| Caso | Singular | Plural | Función |',
    '|---|---|---|---|',
    '| Nominativo | -∅ | -[u]z | Sujeto |',
    '| Dativo | -[a]k | -[u]zk | Objeto indirecto |',
    '',
    '| Caso | 1ª Sg (yo) | 1ª Pl (ns) |',
    '|---|---|---|',
    '| Nominativo | fo | foz |',
    '| Dativo | fak | fozk |',
    '',
    'XIX LEXICO',
    'gor (sustantivo): casa',
].join('\n');

const DOC_PREP_TABLE = [
    '| Caso | Preposición | Función |',
    '|---|---|---|',
    '| Nominativo | - | Sujeto |',
    '| Genitivo | ó / gó | Posesión (de) |',
    '',
    '--- Pronombres de Nominativo ---',
    '| Pronombre | Forma | Significado |',
    '|---|---|---|',
    '| yo | gë | yo |',
    '| tú | bhí | tú |',
    '',
    'XIX LEXICO',
    'elm (sustantivo): flor',
    'elm (sustantivo): flor de nuevo',
].join('\n');

describe('conlangDocStore — conversión', () => {
    it('convierte el documento en entidades con id determinista y preguntas pendientes', () => {
        const data = conlangDocDataFromDocument(parseConlangDocument(DOC_HEADINGS), 'doc.txt');
        expect(data.cases).toHaveLength(2);
        expect(data.cases[0]).toMatchObject({ nombre: 'NOMINATIVO', id: 'caso:nominativo' });
        expect(data.pronouns).toHaveLength(3);
        expect(data.inconsistencies.length).toBeGreaterThan(0);
        expect(data.inconsistencies.every(i => i.status === 'pendiente')).toBe(true);
        expect(data.sourceName).toBe('doc.txt');
    });
});

describe('conlangDocStore — reconciliación', () => {
    it('reimportar el mismo documento no duplica y deja los datos idénticos', () => {
        const first = conlangDocDataFromDocument(parseConlangDocument(DOC_SUFFIX_TABLE));
        const second = conlangDocDataFromDocument(parseConlangDocument(DOC_SUFFIX_TABLE));
        const { data, addedCases, addedPronouns } = reconcileConlangDocData(first, second);
        expect(addedCases).toBe(0);
        expect(addedPronouns).toBe(0);
        expect(data.cases).toHaveLength(first.cases.length);
        expect(data.pronouns).toHaveLength(first.pronouns.length);
        expect(data.cases).toEqual(first.cases);
        expect(data.pronouns).toEqual(first.pronouns);
    });

    it('preserva las ediciones de la persona y el estado revisada al reimportar', () => {
        const doc = parseConlangDocument(DOC_HEADINGS);
        let data = conlangDocDataFromDocument(doc);
        const dat = data.cases.find(c => c.nombre === 'DATIVO')!;
        data = updateStoredCase(data, dat.id, { glosa: 'para, a favor de' });
        const inc = data.inconsistencies[0];
        data = setInconsistencyStatus(data, inc.id, 'revisada');

        const { data: merged } = reconcileConlangDocData(data, conlangDocDataFromDocument(doc));
        expect(merged.cases.find(c => c.id === dat.id)?.glosa).toBe('para, a favor de');
        expect(merged.inconsistencies.find(i => i.id === inc.id)?.status).toBe('revisada');
    });

    it('reconoce una entidad renombrada por su línea de origen y no la duplica', () => {
        const doc = parseConlangDocument(DOC_HEADINGS);
        let data = conlangDocDataFromDocument(doc);
        const nom = data.cases.find(c => c.nombre === 'NOMINATIVO')!;
        data = updateStoredCase(data, nom.id, { nombre: 'NOMINATIVO NUEVO' });
        const { data: merged, addedCases } = reconcileConlangDocData(data, conlangDocDataFromDocument(doc));
        expect(addedCases).toBe(0);
        expect(merged.cases).toHaveLength(2);
        expect(merged.cases.find(c => c.id === nom.id)?.nombre).toBe('NOMINATIVO NUEVO');
    });

    it('agrega solo lo nuevo cuando el documento crece', () => {
        const small = conlangDocDataFromDocument(parseConlangDocument(DOC_SUFFIX_TABLE));
        const grown = DOC_SUFFIX_TABLE.replace(
            '| Dativo | -[a]k | -[u]zk | Objeto indirecto |',
            '| Dativo | -[a]k | -[u]zk | Objeto indirecto |\n| Locativo | -[a]l | -[u]lz | Lugar |',
        );
        const { data, addedCases } = reconcileConlangDocData(small, conlangDocDataFromDocument(parseConlangDocument(grown)));
        expect(addedCases).toBe(1);
        expect(data.cases).toHaveLength(3);
    });

    it('lo guardado que ya no viene en el documento se conserva', () => {
        const full = conlangDocDataFromDocument(parseConlangDocument(DOC_HEADINGS));
        const partial = conlangDocDataFromDocument(parseConlangDocument(DOC_HEADINGS.replace('* DATIVO (para):\n    - Singular: -[a]la\n    - Plural: -[a]lu\n', '')));
        const { data } = reconcileConlangDocData(full, partial);
        expect(data.cases).toHaveLength(2);
    });
});

describe('conlangDocStore — CRUD', () => {
    it('edita y borra casos, pronombres e inconsistencias por id', () => {
        let data = conlangDocDataFromDocument(parseConlangDocument(DOC_PREP_TABLE));
        const gen = data.cases.find(c => c.nombre === 'Genitivo')!;
        data = updateStoredCase(data, gen.id, { singular: 'gó' });
        expect(data.cases.find(c => c.id === gen.id)?.singular).toBe('gó');
        data = deleteStoredCase(data, gen.id);
        expect(data.cases.some(c => c.id === gen.id)).toBe(false);

        const pron = data.pronouns[0];
        data = updateStoredPronoun(data, pron.id, { forma: 'gëë' });
        expect(data.pronouns.find(p => p.id === pron.id)?.forma).toBe('gëë');
        data = deleteStoredPronoun(data, pron.id);
        expect(data.pronouns.some(p => p.id === pron.id)).toBe(false);

        const inc = data.inconsistencies[0];
        data = deleteStoredInconsistency(data, inc.id);
        expect(data.inconsistencies.some(i => i.id === inc.id)).toBe(false);
    });
});

describe('conlangDocStore — ida y vuelta por forma de formato', () => {
    it('encabezados: regenerar casos y pronombres da los mismos valores', () => {
        const doc = parseConlangDocument(DOC_HEADINGS);
        expect(verifyCasesRoundTrip(doc.cases)).toBe(true);
        expect(verifyPronounsRoundTrip(doc.pronouns)).toBe(true);
    });

    it('tabla de sufijos: regenerar casos y pronombres da los mismos valores', () => {
        const doc = parseConlangDocument(DOC_SUFFIX_TABLE);
        expect(doc.cases).toHaveLength(2);
        expect(verifyCasesRoundTrip(doc.cases)).toBe(true);
        expect(verifyPronounsRoundTrip(doc.pronouns)).toBe(true);
        expect(regenerateCasesSection(doc.cases)).toContain('Nominativo');
        expect(regeneratePronounsSection(doc.pronouns)).toContain('fo');
    });

    it('tabla de preposiciones y pronombres por caso: ida y vuelta idéntica', () => {
        const doc = parseConlangDocument(DOC_PREP_TABLE);
        expect(doc.cases).toHaveLength(2);
        expect(verifyCasesRoundTrip(doc.cases)).toBe(true);
        expect(verifyPronounsRoundTrip(doc.pronouns)).toBe(true);
    });
});

describe('conlangDocStore — normalización de frontera', () => {
    it('sanea datos persistidos y descarta lo irreconocible sin lanzar', () => {
        expect(normalizeConlangDocData(undefined)).toBeUndefined();
        expect(normalizeConlangDocData('nope')).toBeUndefined();
        const ok = normalizeConlangDocData({
            cases: [{ nombre: 'NOMINATIVO', glosa: 'sujeto', singular: '-', plural: '', line: 3 }],
            pronouns: 'basura',
            inconsistencies: [{ kind: 'lexico-duplicado', detail: 'd', lines: [1, 2], status: 'revisada' }],
        });
        expect(ok?.cases).toHaveLength(1);
        expect(ok?.cases[0].id).toBe('caso:nominativo');
        expect(ok?.pronouns).toEqual([]);
        expect(ok?.inconsistencies[0].status).toBe('revisada');
    });
});
