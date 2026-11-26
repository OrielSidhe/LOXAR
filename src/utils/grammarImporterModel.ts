/**
 * grammarImporterModel.ts
 * ────────────────────────
 * Conversiones puras del importador de gramática: de `DeclarativeManifest` a
 * `FlexibleGrammar` y ensamblado del resultado de una inducción. Toda la
 * información del resultado se tipa contra las fuentes canónicas; el objeto
 * `structured` conserva siempre un `GrammarManifest` (legacy), nunca un
 * `DeclarativeManifest`, porque ese es el contrato de `FlexibleGrammar`.
 */
import { convertToLegacy } from '../services/grammarParser';
import type {
    DeclarativeManifest,
    ImportValidationReport,
} from '../services/grammar/declarativeFormat';
import type { InductResult } from '../services/grammar/inductFromText';
import type { FlexibleGrammar } from '../types/grammar-flexible';

type ConvertedGrammar = Omit<FlexibleGrammar, 'id' | 'name' | 'storageMode' | 'rawText' | 'lastModified'>;

/** Convierte un manifiesto declarativo validado a la forma flexible persistible. */
export function convertDeclarativeToFlexible(
    manifest: DeclarativeManifest,
    report: ImportValidationReport,
): ConvertedGrammar {
    const legacy = convertToLegacy(manifest);

    const inflection = manifest.strategies
        .filter(s => s.affixRule || s.particleRule || s.toneRule || s.transformationRule)
        .map(s => {
            let pattern = '';
            let replacement = '';
            const conditions: string[] = [];

            if (s.affixRule) {
                pattern = s.affixRule.form || '';
                replacement = s.affixRule.position === 'prefix'
                    ? `{formo}-${pattern}`
                    : `{formo}${pattern}`;
                conditions.push(...(s.appliesToCategories || []));
            } else if (s.particleRule) {
                pattern = s.particleRule.marker || '';
                replacement = s.particleRule.relativePosition === 'before'
                    ? `${pattern} {formo}`
                    : `{formo} ${pattern}`;
                conditions.push(s.particleRule.relativePosition);
            } else if (s.toneRule) {
                pattern = s.toneRule.pattern || '';
                replacement = s.toneRule.description || '';
                conditions.push('tone');
            } else if (s.transformationRule) {
                pattern = s.transformationRule.pattern || '';
                replacement = s.transformationRule.replacement || '';
                conditions.push('mutation');
            }

            return {
                name: s.name || s.id,
                pattern,
                replacement,
                conditions: conditions.length > 0 ? conditions : undefined,
            };
        });

    const wordOrder = [];
    if (manifest.typology.wordOrder) {
        wordOrder.push({
            name: 'orden_canónico',
            order: manifest.typology.wordOrder,
            description: `Orden básico: ${manifest.typology.wordOrder}`,
        });
    }

    return {
        structured: {
            manifest: legacy,
            confidence: report.score / 100,
            uninterpretedSections: report.problems.map(p => p.message),
        },
        computationalRules: {
            inflection,
            wordOrder,
        },
    };
}

/** Ensambla el resultado de la inducción con los metadatos de la importación. */
export function buildFlexibleGrammar(
    result: InductResult,
    text: string,
    fileName?: string,
): FlexibleGrammar {
    const grammar: FlexibleGrammar = {
        ...convertDeclarativeToFlexible(result.manifest, result.report),
        id: crypto.randomUUID(),
        name: fileName || 'Gramática Importada',
        storageMode: 'hybrid',
        rawText: text,
        lastModified: Date.now(),
    };

    const notes = result.notes ?? [];
    if (notes.length === 0) {
        return grammar;
    }

    const prior = grammar.structured;
    return {
        ...grammar,
        structured: {
            manifest: prior?.manifest ?? convertToLegacy(result.manifest),
            confidence: prior?.confidence || result.confidence / 100,
            uninterpretedSections: [
                ...(prior?.uninterpretedSections ?? []),
                ...notes,
            ],
        },
    };
}
