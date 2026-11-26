import { describe, expect, it } from 'vitest';
import { AFFIX_TYPES, isAffixType, parseAffixType } from '../affixTypeModel';

describe('affixTypeModel', () => {
    it('reconoce los cuatro tipos canónicos', () => {
        expect(AFFIX_TYPES).toEqual(['prefijo', 'sufijo', 'infijo', 'desinencia']);
        AFFIX_TYPES.forEach(type => expect(isAffixType(type)).toBe(true));
    });

    it('rechaza valores fuera del catálogo', () => {
        expect(isAffixType('circunfijo')).toBe(false);
        expect(isAffixType('')).toBe(false);
        expect(isAffixType('Sufijo')).toBe(false);
    });

    it('normaliza entradas válidas sin alterarlas', () => {
        expect(parseAffixType('prefijo')).toBe('prefijo');
        expect(parseAffixType('desinencia')).toBe('desinencia');
    });

    it('aplica el valor por defecto sufijo ante entradas inválidas', () => {
        expect(parseAffixType('')).toBe('sufijo');
        expect(parseAffixType('circunfijo')).toBe('sufijo');
        expect(parseAffixType('otro', 'prefijo')).toBe('prefijo');
    });
});
