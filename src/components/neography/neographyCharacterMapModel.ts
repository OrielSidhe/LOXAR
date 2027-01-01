/**
 * neographyCharacterMapModel.ts — Modelo puro del mapa de caracteres.
 *
 * El `characterMap` del perfil (carácter de teclado → id de glifo) es la
 * pieza que permite *usar* la neografía: el Preview en modo SVG y el
 * renderizador de texto del Corpus (`NeographyText`) lo consultan para
 * transcribir. Hasta ahora ningún componente lo editaba: solo podía
 * poblarse por migración o importación de datos. Este modelo concentra la
 * lógica de asignación para que la UI sea fina y testeable sin DOM.
 *
 * Invariantes:
 * - Un carácter apunta a un solo glifo: reasignar *mueve* la asignación.
 * - Un glifo puede tener varios caracteres (mayúscula/minúscula, variantes).
 * - Las claves no admiten espacios: el mapeo de texto (`mapToGlyphIds`)
 *   trabaja por sustitución literal y un espacio rompería las palabras.
 * - Nada muta el mapa recibido: cada operación devuelve un objeto nuevo.
 */

import type { Glyph, NeographyProfile } from '../../types';

export type CharacterMap = NeographyProfile['characterMap'];

export const MAX_CHARACTER_KEY_LENGTH = 4;

/** Caracteres ofrecidos como sugerencia rápida (letras, dígitos, puntuación). */
export const SUGGESTED_CHARACTERS: readonly string[] = [
    ...'abcdefghijklmnopqrstuvwxyz',
    'ñ',
    ...'0123456789',
    '.', ',', ';', ':', '!', '?', '¿', '¡', "'", '-',
];

export interface CharacterKeyValidation {
    ok: boolean;
    /** Clave normalizada (recortada) cuando `ok` es true. */
    value?: string;
    /** Motivo del rechazo, en español, listo para mostrar en la UI. */
    reason?: string;
}

/** Valida y normaliza una clave de carácter escrita por la persona. */
export function validateCharacterKey(raw: string): CharacterKeyValidation {
    const value = raw.trim();
    if (!value) {
        return { ok: false, reason: 'Escribe al menos un carácter.' };
    }
    if (/\s/.test(value)) {
        return { ok: false, reason: 'La asignación no puede contener espacios.' };
    }
    if (value.length > MAX_CHARACTER_KEY_LENGTH) {
        return { ok: false, reason: `Usa como máximo ${MAX_CHARACTER_KEY_LENGTH} caracteres (para secuencias largas están las ligaduras).` };
    }
    return { ok: true, value };
}

/** Id del glifo al que apunta un carácter, o undefined si está libre. */
export function findGlyphIdForCharacter(map: CharacterMap, character: string): string | undefined {
    return map[character.trim()];
}

/**
 * Asigna un carácter a un glifo y devuelve un mapa nuevo. Si el carácter
 * ya apuntaba a otro glifo, la asignación se mueve (un carácter no puede
 * quedar duplicado porque el mapa es clave → glifo).
 */
export function assignCharacterToGlyph(
    map: CharacterMap,
    character: string,
    glyphId: string,
): CharacterMap {
    const key = character.trim();
    if (!key || !glyphId) return map;
    if (map[key] === glyphId) return map;
    return { ...map, [key]: glyphId };
}

/** Quita la asignación de un carácter y devuelve un mapa nuevo. */
export function removeCharacterAssignment(map: CharacterMap, character: string): CharacterMap {
    const key = character.trim();
    if (!(key in map)) return map;
    const next = { ...map };
    delete next[key];
    return next;
}

/** Caracteres asignados a un glifo, ordenados. */
export function getCharactersForGlyph(map: CharacterMap, glyphId: string): string[] {
    return Object.entries(map)
        .filter(([, id]) => id === glyphId)
        .map(([character]) => character)
        .sort((a, b) => a.localeCompare(b));
}

export interface CharacterAssignment {
    character: string;
    glyphId: string;
    /** Glifo resuelto; undefined si la asignación apunta a un glifo borrado. */
    glyph?: Glyph;
}

/** Todas las asignaciones del perfil, ordenadas por carácter, con su glifo. */
export function getCharacterAssignments(profile: NeographyProfile): CharacterAssignment[] {
    const byId = new Map((profile.glyphs || []).map(g => [g.id, g]));
    return Object.entries(profile.characterMap || {})
        .map(([character, glyphId]) => ({ character, glyphId, glyph: byId.get(glyphId) }))
        .sort((a, b) => a.character.localeCompare(b.character));
}

/** Glifos que todavía no tienen ningún carácter asignado. */
export function getUnassignedGlyphs(profile: NeographyProfile): Glyph[] {
    const assigned = new Set(Object.values(profile.characterMap || {}));
    return (profile.glyphs || []).filter(g => !assigned.has(g.id));
}

/** Sugerencias rápidas que aún no están asignadas a ningún glifo. */
export function getAvailableSuggestedCharacters(profile: NeographyProfile): string[] {
    const used = new Set(Object.keys(profile.characterMap || {}));
    return SUGGESTED_CHARACTERS.filter(c => !used.has(c));
}
