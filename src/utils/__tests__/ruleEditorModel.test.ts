import { describe, expect, it } from 'vitest';
import type { CategoryParadigm, SlotRealization } from '../../types';
import {
  SLOT_REALIZATION_KINDS,
  changeRealizationKind,
  getRealizationValue,
  isSlotKind,
  setRealizationValue,
  updateRealizationInParadigms,
} from '../ruleEditorModel';

describe('ruleEditorModel', () => {
  it('valida los kinds del select sin confiar en strings arbitrarios', () => {
    expect(SLOT_REALIZATION_KINDS).toHaveLength(5);
    expect(isSlotKind('affix')).toBe(true);
    expect(isSlotKind('tone')).toBe(true);
    expect(isSlotKind('__proto__')).toBe(false);
    expect(isSlotKind('')).toBe(false);
    expect(isSlotKind(undefined)).toBe(false);
  });

  it('lee el valor editable en cada variante de la union', () => {
    const affix: SlotRealization = { kind: 'affix', position: 'suffix', form: '-t' };
    const mutation: SlotRealization = { kind: 'mutation', ruleId: 'r1' };
    const stem: SlotRealization = { kind: 'stem', replace: 'o' };
    const particle: SlotRealization = { kind: 'particle', form: 'ba' };
    const tone: SlotRealization = { kind: 'tone', ruleId: 'high' };
    expect([affix, mutation, stem, particle, tone].map(getRealizationValue))
      .toEqual(['-t', 'r1', 'o', 'ba', 'high']);
  });

  it('cambia de kind conservando el texto y produciendo una variante valida', () => {
    const affix: SlotRealization = { kind: 'affix', position: 'prefix', form: 'ka-' };
    expect(changeRealizationKind(affix, 'mutation')).toEqual({ kind: 'mutation', ruleId: 'ka-' });
    expect(changeRealizationKind(affix, 'stem')).toEqual({ kind: 'stem', replace: 'ka-' });
    expect(changeRealizationKind(affix, 'particle')).toEqual({ kind: 'particle', form: 'ka-' });
    expect(changeRealizationKind(affix, 'tone')).toEqual({ kind: 'tone', ruleId: 'ka-' });
    expect(changeRealizationKind(affix, 'affix')).toEqual({ kind: 'affix', position: 'prefix', form: 'ka-' });
    expect(changeRealizationKind({ kind: 'mutation', ruleId: 'r1' }, 'affix'))
      .toEqual({ kind: 'affix', position: 'suffix', form: 'r1' });
  });

  it('escribe el valor en el campo que exige la variante actual', () => {
    expect(setRealizationValue({ kind: 'affix', position: 'suffix', form: '-x' }, '-n'))
      .toEqual({ kind: 'affix', position: 'suffix', form: '-n' });
    expect(setRealizationValue({ kind: 'mutation', ruleId: 'r1' }, 'r2'))
      .toEqual({ kind: 'mutation', ruleId: 'r2' });
    expect(setRealizationValue({ kind: 'stem', replace: 'a' }, 'e'))
      .toEqual({ kind: 'stem', replace: 'e' });
    expect(setRealizationValue({ kind: 'particle', form: 'ba' }, 'ka'))
      .toEqual({ kind: 'particle', form: 'ka' });
    expect(setRealizationValue({ kind: 'tone', ruleId: 'low' }, 'high'))
      .toEqual({ kind: 'tone', ruleId: 'high' });
  });

  it('modifica solo la ranura objetivo de la categoria objetivo', () => {
    const paradigms: CategoryParadigm[] = [
      { category: 'verbo', slots: [
        { feature: 'tense', order: 1, realization: { kind: 'affix', position: 'suffix', form: '-t' } },
        { feature: 'number', order: 2, realization: { kind: 'stem', replace: 'a' } },
      ] },
      { category: 'sustantivo', slots: [
        { feature: 'case', order: 1, realization: { kind: 'affix', position: 'prefix', form: 'ka-' } },
      ] },
    ];
    const next = updateRealizationInParadigms(paradigms, 'verbo', 1, realization => setRealizationValue(realization, 'e'));
    expect(next[0].slots[0]).toBe(paradigms[0].slots[0]);
    expect(next[0].slots[1].realization).toEqual({ kind: 'stem', replace: 'e' });
    expect(next[1]).toBe(paradigms[1]);
  });
});
