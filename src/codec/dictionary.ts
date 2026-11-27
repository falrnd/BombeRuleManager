import {
  DICTIONARY_BASE64,
  DICTIONARY_COMMIT,
  DICTIONARY_SHA256,
  DICTIONARY_SIZE,
} from './dictionary-data';

export { DICTIONARY_COMMIT, DICTIONARY_SHA256, DICTIONARY_SIZE };

let cachedDictionary: Uint8Array | null = null;

/**
 * Decode the embedded Bombe zstd dictionary into a Uint8Array (cached).
 */
export function getDictionary(): Uint8Array {
  return (cachedDictionary ??= Uint8Array.from(
    atob(DICTIONARY_BASE64),
    (c) => c.charCodeAt(0)
  ));
}
