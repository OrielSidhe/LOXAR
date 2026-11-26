import { describe, it, expect } from 'vitest';
import { AFFIX_POSITIONS, parseAffixPosition } from '../GrammarStrategiesPanel';

describe('parseAffixPosition', () => {
  it('conserva las cuatro posiciones canónicas del dominio', () => {
    expect(AFFIX_POSITIONS).toEqual(['prefix', 'suffix', 'infix', 'circumfix']);
    for (const position of AFFIX_POSITIONS) {
      expect(parseAffixPosition(position)).toBe(position);
    }
  });

  it('degrada a prefix ante un valor inesperado del select', () => {
    expect(parseAffixPosition('')).toBe('prefix');
    expect(parseAffixPosition('PREFIX')).toBe('prefix');
    expect(parseAffixPosition('enclitic')).toBe('prefix');
    expect(parseAffixPosition('<script>')).toBe('prefix');
  });
});
