import type { CategoryParadigm, SlotRealization } from '../types';

export type SlotKind = SlotRealization['kind'];

export const SLOT_REALIZATION_KINDS: readonly SlotKind[] = [
  'affix', 'mutation', 'stem', 'particle', 'tone',
];

export function isSlotKind(value: unknown): value is SlotKind {
  return typeof value === 'string' && (SLOT_REALIZATION_KINDS as readonly string[]).includes(value);
}

/** Text editable in the UI, regardless of which union variant stores it. */
export function getRealizationValue(realization: SlotRealization): string {
  if ('form' in realization) return realization.form;
  if ('ruleId' in realization) return realization.ruleId;
  return realization.replace;
}

/** Writes the edited text to the field that the current variant actually uses. */
export function setRealizationValue(realization: SlotRealization, value: string): SlotRealization {
  if ('form' in realization) return { ...realization, form: value };
  if ('ruleId' in realization) return { ...realization, ruleId: value };
  return { ...realization, replace: value };
}

/** Switches the discriminating kind, carrying the text over to a valid variant. */
export function changeRealizationKind(realization: SlotRealization, kind: SlotKind): SlotRealization {
  const value = getRealizationValue(realization);
  switch (kind) {
    case 'affix': {
      const position = realization.kind === 'affix' ? realization.position : 'suffix';
      return { kind: 'affix', position, form: value };
    }
    case 'particle':
      return { kind: 'particle', form: value };
    case 'mutation':
      return { kind: 'mutation', ruleId: value };
    case 'tone':
      return { kind: 'tone', ruleId: value };
    case 'stem':
      return { kind: 'stem', replace: value };
  }
}

/** Replaces one slot realization without mutating the incoming paradigms. */
export function updateRealizationInParadigms(
  paradigms: CategoryParadigm[],
  category: string,
  slotIndex: number,
  update: (realization: SlotRealization) => SlotRealization,
): CategoryParadigm[] {
  return paradigms.map(paradigm => {
    if (paradigm.category !== category) return paradigm;
    return {
      ...paradigm,
      slots: paradigm.slots.map((slot, index) =>
        index === slotIndex ? { ...slot, realization: update(slot.realization) } : slot),
    };
  });
}
