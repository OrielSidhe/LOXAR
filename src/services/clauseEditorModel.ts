/**
 * Capa de estado del Editor de cláusulas (v1).
 *
 * Traduce entre la superficie gráfica (bloques clicables por enchufe) y el
 * motor de cláusulas (`clauseEngine`): el editor nunca escribe strings de
 * cláusula ni regex; elige piezas del léxico y enchufes del perfil, y el
 * motor realiza. Todo lo que el motor no puede resolver queda como hueco
 * o pregunta en la Realizacion, sin inventar formas.
 *
 * Las funciones de estado son puras (devuelven un estado nuevo) para poder
 * probar el flujo selección → cláusula → realización sin montar la UI.
 */

import {
    exportarPerfilMd,
    importarPerfilMd,
    realizarClausula,
    type Clausula,
    type PerfilLengua,
    type Realizacion,
} from './clauseEngine';
import type { ConlangLexiconEntry } from './conlangDocImporter';
import type { LexiconEntry } from '../types';

/** Una pieza del editor: un enchufe del perfil ocupado por una entrada. */
export interface EditorPieza {
    id: string;
    /** Nombre del caso en la lengua; debe existir en perfil.enchufes. */
    enchufe: string;
    /** Forma o significado exacto de una entrada del léxico. */
    lex: string;
    /** Calificadores (forma o significado); concuerdan con esta pieza. */
    calificadores: string[];
}

export interface ClauseEditorState {
    perfil: PerfilLengua;
    /** Forma o significado exacto del verbo en el léxico. */
    accion: string;
    /** Forma verbal declarada; vacío = hueco honesto del motor. */
    formaVerbal: string;
    piezas: EditorPieza[];
    /** Contador interno para ids estables de pieza (p1, p2, …). */
    siguienteId: number;
}

/**
 * Perfil de demostración: enchufes mínimos para probar el editor sin
 * importar nada. NO es una lengua de Arturo; es un juguete etiquetado.
 */
export const PERFIL_EJEMPLO: PerfilLengua = {
    nombre: 'Ejemplo',
    orden: 'A V P C',
    enchufes: {
        Nominativo: { nombre: 'Nominativo', glosa: 'sujeto', rolBase: 'actor', marcado: 'cero' },
        Acusativo: { nombre: 'Acusativo', glosa: 'objeto', rolBase: 'paciente', marcado: 'caso', sufijo: '-[a]r' },
        Locativo: { nombre: 'Locativo', glosa: 'lugar (en)', rolBase: 'circunstancia', marcado: 'caso', sufijo: '-[a]l' },
    },
};

/** Léxico de demostración, compañero de PERFIL_EJEMPLO. */
export const LEXICO_EJEMPLO: ConlangLexiconEntry[] = [
    { forma: 'mira', categoria: 'verbo', significado: 'ver', line: 1, formato: 'parentesis' },
    { forma: 'sol', categoria: 'sustantivo', significado: 'sol', line: 2, formato: 'parentesis' },
    { forma: 'luna', categoria: 'sustantivo', significado: 'luna', line: 3, formato: 'parentesis' },
    { forma: 'mar', categoria: 'sustantivo', significado: 'mar', line: 4, formato: 'parentesis' },
    { forma: 'grande', categoria: 'adjetivo', significado: 'grande', line: 5, formato: 'parentesis' },
];

/**
 * Adapta el léxico de la app (LexiconEntry) al formato del motor
 * (ConlangLexiconEntry). La forma es el primer léxema (o la raíz si no hay
 * léxema); el significado, el primero declarado. Las entradas sin forma se
 * omiten; los duplicados se conservan: el motor los reporta como preguntas.
 */
export function adaptarLexico(entries: LexiconEntry[]): ConlangLexiconEntry[] {
    const adaptadas: ConlangLexiconEntry[] = [];
    entries.forEach((entry, i) => {
        const forma = (entry.Léxema?.find((l) => l.trim()) ?? entry.Raíz ?? '').trim();
        if (!forma) return;
        adaptadas.push({
            forma,
            categoria: entry.Categoría ?? '',
            significado: entry.Significado?.find((s) => s.trim()) ?? '',
            line: i + 1,
            formato: 'parentesis',
        });
    });
    return adaptadas;
}

/** Estado inicial: perfil de ejemplo con dos piezas ya enchufadas. */
export function crearEstadoInicial(perfil: PerfilLengua = PERFIL_EJEMPLO): ClauseEditorState {
    const nombres = Object.keys(perfil.enchufes);
    const estado: ClauseEditorState = {
        perfil,
        accion: '',
        formaVerbal: '',
        piezas: [],
        siguienteId: 1,
    };
    if (nombres.length > 0) {
        return agregarPieza(estado, nombres[0]);
    }
    return estado;
}

export function agregarPieza(estado: ClauseEditorState, enchufe: string): ClauseEditorState {
    const pieza: EditorPieza = { id: `p${estado.siguienteId}`, enchufe, lex: '', calificadores: [] };
    return { ...estado, piezas: [...estado.piezas, pieza], siguienteId: estado.siguienteId + 1 };
}

export function quitarPieza(estado: ClauseEditorState, id: string): ClauseEditorState {
    return { ...estado, piezas: estado.piezas.filter((p) => p.id !== id) };
}

export function actualizarPieza(
    estado: ClauseEditorState,
    id: string,
    cambios: Partial<Pick<EditorPieza, 'enchufe' | 'lex'>>,
): ClauseEditorState {
    return {
        ...estado,
        piezas: estado.piezas.map((p) => (p.id === id ? { ...p, ...cambios } : p)),
    };
}

export function agregarCalificador(estado: ClauseEditorState, id: string, lex: string): ClauseEditorState {
    if (!lex) return estado;
    return {
        ...estado,
        piezas: estado.piezas.map((p) =>
            p.id === id && !p.calificadores.includes(lex)
                ? { ...p, calificadores: [...p.calificadores, lex] }
                : p,
        ),
    };
}

export function quitarCalificador(estado: ClauseEditorState, id: string, lex: string): ClauseEditorState {
    return {
        ...estado,
        piezas: estado.piezas.map((p) =>
            p.id === id ? { ...p, calificadores: p.calificadores.filter((c) => c !== lex) } : p,
        ),
    };
}

export function fijarPerfil(estado: ClauseEditorState, perfil: PerfilLengua): ClauseEditorState {
    // Las piezas se conservan tal cual: si un enchufe ya no existe en el
    // perfil nuevo, el motor lo reporta como pregunta, no se borra en silencio.
    return { ...estado, perfil };
}

export function fijarAccion(estado: ClauseEditorState, accion: string): ClauseEditorState {
    return { ...estado, accion };
}

export function fijarFormaVerbal(estado: ClauseEditorState, formaVerbal: string): ClauseEditorState {
    return { ...estado, formaVerbal };
}

/** Construye la Clausula del motor desde el estado del editor. */
export function clausulaDesdeEstado(estado: ClauseEditorState): Clausula {
    const formaVerbal = estado.formaVerbal.trim();
    return {
        accion: estado.accion,
        formaVerbal: formaVerbal ? formaVerbal : undefined,
        piezas: estado.piezas
            .filter((p) => p.lex.trim())
            .map((p) => ({
                id: p.id,
                enchufe: p.enchufe,
                lex: p.lex,
                calificadores: p.calificadores.map((lex) => ({ lex })),
            })),
    };
}

/** Realiza la cláusula del editor con el motor, sin tocar el estado. */
export function realizarDesdeEstado(estado: ClauseEditorState, lexico: ConlangLexiconEntry[]): Realizacion {
    return realizarClausula(clausulaDesdeEstado(estado), estado.perfil, lexico);
}

/** El perfil del editor en Markdown (round-trip del motor). */
export function perfilAMarkdown(estado: ClauseEditorState): string {
    return exportarPerfilMd(estado.perfil);
}

/** Carga un perfil desde Markdown (round-trip del motor). */
export function perfilDesdeMarkdown(md: string): PerfilLengua {
    return importarPerfilMd(md);
}

/**
 * Serializa la cláusula del editor a Markdown legible. Formato propio y
 * mínimo, pensado para ida y vuelta exacta del estado (no de la
 * realización: esa la recalcula el motor al reimportar).
 */
export function exportarClausulaMd(estado: ClauseEditorState): string {
    const lineas = [`# Cláusula: ${estado.perfil.nombre}`, `Acción: ${estado.accion}`];
    if (estado.formaVerbal.trim()) lineas.push(`Forma verbal: ${estado.formaVerbal.trim()}`);
    lineas.push('', '## Piezas');
    for (const pieza of estado.piezas) {
        const cals = pieza.calificadores.length ? ` | califica: ${pieza.calificadores.join(', ')}` : '';
        lineas.push(`- ${pieza.enchufe}: ${pieza.lex}${cals}`);
    }
    return lineas.join('\n') + '\n';
}

/** Reimporta el Markdown de exportarClausulaMd sobre el perfil dado. */
export function importarClausulaMd(md: string, perfil: PerfilLengua): ClauseEditorState {
    const accion = md.match(/^Acción: (.*)$/m)?.[1]?.trim() ?? '';
    const formaVerbal = md.match(/^Forma verbal: (.*)$/m)?.[1]?.trim() ?? '';
    const piezas: EditorPieza[] = [];
    for (const linea of md.split('\n')) {
        if (!linea.startsWith('- ')) continue;
        const cuerpo = linea.slice(2);
        const sepCal = cuerpo.indexOf(' | califica: ');
        const principal = sepCal >= 0 ? cuerpo.slice(0, sepCal) : cuerpo;
        const sep = principal.indexOf(': ');
        if (sep < 0) continue;
        const calificadores =
            sepCal >= 0
                ? cuerpo
                      .slice(sepCal + ' | califica: '.length)
                      .split(',')
                      .map((c) => c.trim())
                      .filter(Boolean)
                : [];
        piezas.push({
            id: `p${piezas.length + 1}`,
            enchufe: principal.slice(0, sep).trim(),
            lex: principal.slice(sep + 2).trim(),
            calificadores,
        });
    }
    return { perfil, accion, formaVerbal, piezas, siguienteId: piezas.length + 1 };
}
