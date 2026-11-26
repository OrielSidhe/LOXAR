import type { DerivationalAffix } from '../types';

/** Unión canónica derivada del tipo persistido, sin duplicar literales. */
export type AffixType = DerivationalAffix['type'];

export const AFFIX_TYPES: readonly AffixType[] = ['prefijo', 'sufijo', 'infijo', 'desinencia'];

export const isAffixType = (value: string): value is AffixType =>
    (AFFIX_TYPES as readonly string[]).includes(value);

/**
 * Normaliza un valor libre de un `<select>` al catálogo canónico.
 * El valor por defecto conserva el comportamiento previo del editor (`sufijo`).
 */
export const parseAffixType = (value: string, fallback: AffixType = 'sufijo'): AffixType =>
    isAffixType(value) ? value : fallback;
