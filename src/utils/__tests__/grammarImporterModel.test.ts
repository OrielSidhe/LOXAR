/**
 * grammarImporterModel.test.ts — CLN/P1: conversión tipada del importador sin `any`.
 *
 * Fija que `structured.manifest` sigue siendo un `GrammarManifest` legacy incluso
 * cuando la inducción aporta notas, y que los metadatos del resultado se conservan.
 */
import { describe, it, expect } from 'vitest';
import { buildFlexibleGrammar, convertDeclarativeToFlexible } from '../grammarImporterModel';
import type {
    DeclarativeManifest,
    ImportValidationReport,
} from '../../services/grammar/declarativeFormat';
import type { InductResult } from '../../services/grammar/inductFromText';

const manifest = (overrides: Partial<DeclarativeManifest> = {}): DeclarativeManifest => ({
    name: 'TestLang',
    typology: {
        wordOrder: 'SOV',
        morphology: 'agglutinative',
        headDirection: 'head-final',
        alignment: 'nominative',
    },
    phonology: { consonants: [], vowels: [], syllableStructures: ['CV'] },
    paradigms: [],
    strategies: [],
    mutationRules: [],
    exceptions: [],
    roles: [],
    ...overrides,
});

const report = (overrides: Partial<ImportValidationReport> = {}): ImportValidationReport => ({
    ok: true,
    score: 80,
    sections: {
        phonology: 'ok',
        typology: 'ok',
        paradigms: 'ok',
        strategies: 'ok',
        exceptions: 'ok',
        roles: 'ok',
    },
    problems: [],
    suggestions: [],
    ...overrides,
});

const result = (overrides: Partial<InductResult> = {}): InductResult => ({
    manifest: manifest(),
    confidence: 90,
    method: 'local',
    parseReport: { sectionsFound: [], sectionsUnparsed: [], paradigmsExtracted: 0, exceptionsExtracted: 0, warnings: [] },
    report: report(),
    ...overrides,
});

describe('convertDeclarativeToFlexible', () => {
    it('deriva reglas de afijo y orden canónico desde el manifiesto declarativo', () => {
        const converted = convertDeclarativeToFlexible(
            manifest({
                strategies: [
                    { id: 's1', name: 'Plural', type: 'affix', affixRule: { position: 'suffix', form: '-k' }, appliesToCategories: ['noun'] },
                    { id: 's2', name: 'Focus', type: 'particle', particleRule: { marker: 'ba', relativePosition: 'before' } },
                    { id: 's3', name: 'Tono', type: 'tone', toneRule: { pattern: 'H', description: 'tono alto' } },
                    { id: 's4', name: 'Mutación', type: 'mutation', transformationRule: { pattern: 'p', replacement: 'b' } },
                ],
            }),
            report({ score: 60, problems: [{ severity: 'warning', location: 'roles', message: 'rol sin ejemplo' }] }),
        );

        expect(converted.computationalRules.inflection).toEqual([
            { name: 'Plural', pattern: '-k', replacement: '{formo}-k', conditions: ['noun'] },
            { name: 'Focus', pattern: 'ba', replacement: 'ba {formo}', conditions: ['before'] },
            { name: 'Tono', pattern: 'H', replacement: 'tono alto', conditions: ['tone'] },
            { name: 'Mutación', pattern: 'p', replacement: 'b', conditions: ['mutation'] },
        ]);
        expect(converted.computationalRules.wordOrder).toEqual([
            { name: 'orden_canónico', order: 'SOV', description: 'Orden básico: SOV' },
        ]);
        expect(converted.structured?.confidence).toBe(0.6);
        expect(converted.structured?.uninterpretedSections).toEqual(['rol sin ejemplo']);
        expect(converted.structured?.manifest).toHaveProperty('meta');
    });
});

describe('buildFlexibleGrammar', () => {
    it('ensambla metadatos híbridos y conserva el texto original', () => {
        const grammar = buildFlexibleGrammar(result(), '§ Reglas', 'Mi Gramática');
        expect(grammar).toMatchObject({
            name: 'Mi Gramática',
            storageMode: 'hybrid',
            rawText: '§ Reglas',
        });
        expect(typeof grammar.id).toBe('string');
        expect(grammar.lastModified).toBeGreaterThan(0);
    });

    it('usa el nombre por defecto cuando no hay archivo', () => {
        expect(buildFlexibleGrammar(result(), 'texto').name).toBe('Gramática Importada');
    });

    it('añade las notas sin reemplazar el manifiesto legacy', () => {
        const converted = convertDeclarativeToFlexible(manifest(), report({ problems: [{ severity: 'info', location: 'typology', message: 'nota local' }] }));
        const grammar = buildFlexibleGrammar(
            result({ notes: ['nota IA'], report: report({ problems: [{ severity: 'info', location: 'typology', message: 'nota local' }] }) }),
            'texto',
        );

        expect(grammar.structured?.uninterpretedSections).toEqual(['nota local', 'nota IA']);
        const legacy = grammar.structured?.manifest;
        expect(legacy?.typology).toEqual(converted.structured?.manifest.typology);
        expect(legacy?.meta.author).toBe('AI Importer');
        expect(legacy).not.toHaveProperty('sectionsFound');
    });

    it('usa la confianza de la inducción solo cuando la del reporte es cero', () => {
        const fallback = buildFlexibleGrammar(
            result({ confidence: 70, report: report({ score: 0 }), notes: ['nota IA'] }),
            'texto',
        );
        expect(fallback.structured?.confidence).toBeCloseTo(0.7);
        const withReport = buildFlexibleGrammar(
            result({ confidence: 70, notes: ['nota IA'] }),
            'texto',
        );
        expect(withReport.structured?.confidence).toBeCloseTo(0.8);
    });

    it('no toca `structured` cuando la inducción no reporta notas', () => {
        const grammar = buildFlexibleGrammar(result(), 'texto');
        expect(grammar.structured?.uninterpretedSections).toEqual([]);
        expect(grammar.structured?.confidence).toBeCloseTo(0.8);
    });
});
