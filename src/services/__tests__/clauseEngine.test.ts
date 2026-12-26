import { describe, expect, it } from 'vitest';
import {
    auditarFormas,
    declinarPorRegla,
    exportarPerfilMd,
    importarPerfilMd,
    perfilDesdeDocumento,
    realizarClausula,
    resumenInventarios,
    validarInventario,
    type PerfilLengua,
} from '../clauseEngine';
import type { ConlangCase, ConlangDocument, ConlangLexiconEntry } from '../conlangDocImporter';

const entrada = (forma: string, significado: string, line = 1): ConlangLexiconEntry => ({
    forma,
    categoria: 'sustantivo',
    significado,
    line,
    formato: 'parentesis',
});

const caso = (nombre: string, glosa: string, singular: string): ConlangCase => ({
    nombre,
    glosa,
    singular,
    plural: '',
    line: 1,
});

const docConCasos = (casos: ConlangCase[]): ConlangDocument => ({
    sections: [],
    lexicon: [],
    cases: casos,
    pronouns: [],
    inconsistencies: [],
});

// Inventarios del tamaño real de las lenguas de Arturo (corrida 2026-12-23):
// QUAVANOL 42 casos, KWZVAZGOR 9, GARDIM 7. Nombres reales donde el reporte
// los cita; el resto son relleno sintético solo para el conteo.
const NOMBRES_QUAVANOL = [
    'NOMINATIVO', 'ACUSATIVO', 'ABESIVO', 'COMITATIVO', 'CONCESIVO', 'ECUATIVO',
    'ESIVO', 'ADLATIVO 2', 'ANTELATIVO', 'LATIVO 2', 'INTRATIVO', 'INTERSIVO',
    'PROLATIVO', 'SUBESIVO 2', 'AUTORITATIVO', 'ADVERSATIVO', 'ABLATIVO 2',
    'CAUSAL', 'PRETEMPORAL', 'TERMINATIVO 2', 'LOCATIVO', 'ALATIVO',
];
const inventario = (nombres: string[], total: number): ConlangCase[] => {
    const casos = nombres.map((n) => caso(n, `glosa de ${n}`, n === 'NOMINATIVO' ? 'sin sufijo' : '-[a]r'));
    for (let i = casos.length; i < total; i++) casos.push(caso(`CASO SINTETICO ${i}`, 'relleno', '-x'));
    return casos;
};

describe('enchufes nombrados: caben los inventarios reales', () => {
    it.each([
        ['QUAVANOL', inventario(NOMBRES_QUAVANOL, 42), 42],
        ['KWZVAZGOR', inventario(['Nominativo', 'Acusativo', 'Autoría', 'Herramienta'], 9), 9],
        ['GARDIM', inventario(['Nominativo', 'Acusativo', 'Alativo', 'Locativo'], 7), 7],
    ])('%s: %i casos entran sin colapsar', (nombre, casos, total) => {
        const perfil = perfilDesdeDocumento(nombre, 'A V P C', docConCasos(casos));
        const resultado = validarInventario(casos.map((c) => c.nombre), perfil);
        expect(resultado).toEqual({
            casosReales: total,
            enchufesEnPerfil: total,
            faltan: [],
            sobran: [],
            cabenTodos: true,
        });
    });

    it('el nominativo «sin sufijo» se marca cero, no genera hueco falso', () => {
        const perfil = perfilDesdeDocumento('QUAVANOL', 'A V P', docConCasos(inventario(NOMBRES_QUAVANOL, 42), ), {
            rolDe: (c) => (c.nombre === 'NOMINATIVO' ? 'actor' : c.nombre === 'ACUSATIVO' ? 'paciente' : 'circunstancia'),
        });
        expect(perfil.enchufes['NOMINATIVO'].marcado).toBe('cero');
        const r = realizarClausula(
            { accion: 'saltar', piezas: [{ id: '1', enchufe: 'NOMINATIVO', lex: 'fuego' }] },
            perfil,
            [entrada('esel', 'fuego'), entrada('tamp-', 'saltar')],
        );
        expect(r.texto).toBe('esel.');
        expect(r.huecos.map((h) => h.falta)).toEqual(['falta la forma verbal de «tamp-» (saltar)']);
    });
});

describe('declinación desde la regla', () => {
    it('vocal de enlace solo tras consonante', () => {
        expect(declinarPorRegla('alor', '-[a]r')).toBe('alorar');
        expect(declinarPorRegla('flare', '-[a]r')).toBe('flarer');
    });
    it('elisión de vocal repetida en la junta', () => {
        expect(declinarPorRegla('mora', '-a')).toBe('mora');
    });
    it('sufijo no aplicable devuelve null (hueco honesto)', () => {
        expect(declinarPorRegla('var', 'preposición suelta')).toBeNull();
    });
});

describe('realización con concordancia y huecos honestos', () => {
    const perfil: PerfilLengua = {
        nombre: 'QUAVANOL',
        orden: 'A V P C',
        enchufes: {
            NOMINATIVO: { nombre: 'NOMINATIVO', glosa: 'sujeto', rolBase: 'actor', marcado: 'cero' },
            ACUSATIVO: { nombre: 'ACUSATIVO', glosa: 'objeto directo', rolBase: 'paciente', marcado: 'caso', sufijo: '-[a]r' },
            'ABLATIVO 2': { nombre: 'ABLATIVO 2', glosa: 'desde', rolBase: 'circunstancia', marcado: 'caso', sufijo: '-[o]n' },
        },
    };
    const lexico = [
        entrada('edeliro', 'héroe'),
        entrada('gaure', 'fuerte'),
        entrada('ev-', 'ver'),
        entrada('flare', 'tiniebla'),
        entrada('var', 'casa'),
    ];

    it('el calificador hereda el caso del núcleo y cada pieza conserva su caso nombrado', () => {
        const r = realizarClausula(
            {
                accion: 'ver',
                piezas: [
                    { id: 'a', enchufe: 'NOMINATIVO', lex: 'héroe', calificadores: [{ lex: 'fuerte' }] },
                    { id: 'p', enchufe: 'ACUSATIVO', lex: 'tiniebla' },
                    { id: 'c', enchufe: 'ABLATIVO 2', lex: 'casa' },
                ],
            },
            perfil,
            lexico,
        );
        expect(r.texto).toBe('edeliro gaure flarer varon.');
        expect(r.glosa.map((g) => g.glosa)).toContain('fuerte [concuerda en NOMINATIVO con héroe]');
        expect(r.glosa.map((g) => g.glosa)).toContain('casa [ABLATIVO 2: desde, por regla]');
        // Único hueco: la forma verbal, que el archivo guarda como raíz + regla.
        expect(r.huecos).toHaveLength(1);
        expect(r.huecos[0].falta).toContain('forma verbal');
    });

    it('un enchufe que no existe es pregunta inmediata, no hueco silencioso', () => {
        const r = realizarClausula(
            { accion: 'ver', piezas: [{ id: 'x', enchufe: 'ABLATIVE 3', lex: 'casa' }] },
            perfil,
            lexico,
        );
        expect(r.preguntas).toHaveLength(1);
        expect(r.preguntas[0].kind).toBe('enchufe-inexistente');
        expect(r.preguntas[0].opciones).toEqual(['error', 'excepción válida', 'homofonía intencional']);
    });

    it('partícula real de GARDIM: «gë elm ar orgem»', () => {
        const gardim: PerfilLengua = {
            nombre: 'GARDIM',
            orden: 'A P C V',
            enchufes: {
                Nominativo: { nombre: 'Nominativo', glosa: 'sujeto', rolBase: 'actor', marcado: 'cero' },
                Acusativo: { nombre: 'Acusativo', glosa: 'objeto', rolBase: 'paciente', marcado: 'cero' },
                Locativo: { nombre: 'Locativo', glosa: 'en', rolBase: 'circunstancia', marcado: 'particula', particula: 'ar' },
            },
        };
        const r = realizarClausula(
            {
                accion: 'ver',
                piezas: [
                    { id: 'a', enchufe: 'Nominativo', lex: 'yo' },
                    { id: 'p', enchufe: 'Acusativo', lex: 'flor' },
                    { id: 'c', enchufe: 'Locativo', lex: 'montaña' },
                ],
            },
            gardim,
            [entrada('gë', 'yo'), entrada('elm', 'flor'), entrada('orgem', 'montaña'), entrada('asca', 'ver')],
        );
        expect(r.texto).toBe('gë elm ar orgem.');
        expect(r.huecos).toHaveLength(1); // solo el presente de asca
    });
});

describe('tres inventarios y auditoría sin auto-colisión', () => {
    it('resumenInventarios devuelve el triple real, sin forzar celdas al léxico', () => {
        const doc: ConlangDocument = {
            sections: [],
            lexicon: [entrada('esel', 'fuego'), entrada('var', 'casa')],
            cases: [caso('NOMINATIVO', 'sujeto', 'sin sufijo')],
            pronouns: [{ caso: 'NOMINATIVO', persona: '1ª persona', forma: 'en', glosa: 'yo', line: 1 }],
            inconsistencies: [],
        };
        expect(resumenInventarios(doc)).toEqual({ entradas: 2, casos: 1, pronombres: 1 });
    });

    it('una forma no colisiona consigo misma; duplicadas reales sí se preguntan', () => {
        const lexico = [
            entrada('ash', 'yo', 10),
            entrada('elm', 'flor', 650),
            entrada('elm', 'flor', 699),
            entrada('var', 'capitán', 3064),
            entrada('var', 'casa', 3082),
        ];
        const preguntas = auditarFormas(lexico);
        expect(preguntas).toHaveLength(2);
        expect(preguntas.find((p) => p.detail.includes('elm'))?.kind).toBe('entrada-duplicada');
        expect(preguntas.find((p) => p.detail.includes('var'))?.kind).toBe('forma-duplicada');
    });
});

describe('ida y vuelta Markdown del perfil', () => {
    it('exportar e importar enchufes nombrados es idéntico', () => {
        const perfil = perfilDesdeDocumento('QUAVANOL', 'A V P C', docConCasos(inventario(NOMBRES_QUAVANOL, 42)));
        const md = exportarPerfilMd(perfil);
        expect(importarPerfilMd(md)).toEqual(perfil);
        expect(exportarPerfilMd(importarPerfilMd(md))).toBe(md);
    });
});
