import { describe, expect, it } from 'vitest';
import { getExtraStringArray } from '../extraData';

describe('getExtraStringArray', () => {
  it('returns the stored array for a valid string-array field', () => {
    expect(getExtraStringArray({ notes: ['hogar', 'casa'] }, 'notes')).toEqual(['hogar', 'casa']);
  });

  it('returns an empty array when metadata or the key is absent', () => {
    expect(getExtraStringArray(undefined, 'notes')).toEqual([]);
    expect(getExtraStringArray({}, 'notes')).toEqual([]);
  });

  it('rejects non-array values without throwing', () => {
    expect(getExtraStringArray({ notes: 'hogar' }, 'notes')).toEqual([]);
    expect(getExtraStringArray({ notes: 42 }, 'notes')).toEqual([]);
    expect(getExtraStringArray({ notes: { a: 1 } }, 'notes')).toEqual([]);
  });

  it('filters out non-string members of a mixed array', () => {
    expect(getExtraStringArray({ affixes: ['al', 3, null, 'ka'] }, 'affixes')).toEqual(['al', 'ka']);
  });
});
