import type { LexiconExtraData } from '../types';

/**
 * Reads a string-array field from unstructured lexicon metadata.
 * Persisted `extraData` may contain legacy or user-authored values of any shape,
 * so the value is validated at the boundary instead of being cast blindly.
 */
export function getExtraStringArray(
  extraData: LexiconExtraData | undefined,
  key: string,
): string[] {
  const value = extraData?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item: unknown): item is string => typeof item === 'string');
}
