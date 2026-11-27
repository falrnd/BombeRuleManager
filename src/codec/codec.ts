import {
  init as initZstdWasm,
  createDCtx,
  freeDCtx,
  decompressUsingDict,
  createCCtx,
  freeCCtx,
  compressUsingDict,
} from '@bokuweb/zstd-wasm';
import { getDictionary } from './dictionary';

// --- Clipboard <-> JSON ---

/**
 * Decode a Bombe clipboard string (either Braille-compressed or plaintext JSON with header)
 * into the pure JSON string (starting at '{').
 */
export async function decodeToJsonString(clipboardText: string): Promise<string> {
  const rawBytes = brailleToBytes(clipboardText);
  if (rawBytes.length > 0) {
    const decompressed = await decompressWithDict(rawBytes);
    const braceIdx = decompressed.indexOf('{');
    if (braceIdx === -1) {
      throw new Error('Decompressed data does not contain JSON object');
    }
    return decompressed.slice(braceIdx);
  }

  const braceIdx = clipboardText.indexOf('{');
  if (braceIdx === -1) {
    throw new Error('Input does not contain Braille data or JSON object');
  }
  return clipboardText.slice(braceIdx);
}

/**
 * Encode a JSON string into Bombe's clipboard format.
 */
export async function encodeFromJsonString(
  jsonText: string,
  options: { title?: string; compress?: boolean; level?: number } = {}
): Promise<string> {
  const title = options.title ?? 'Rules';
  const compress = options.compress ?? true;
  const level = options.level ?? 22;

  if (!compress) {
    return `Bombe ${title}:\n${jsonText}\n`;
  }

  const compressed = await compressWithDict(jsonText, level);
  const braille = bytesToBraille(compressed);
  return `Bombe ${title}:\n${braille}\n`;
}

// --- zstd with Bombe dictionary ---

let initPromise: Promise<void> | null = null;

/**
 * Initialize zstd-wasm. Safe to call concurrently or multiple times.
 */
export function initCodec(): Promise<void> {
  if (!initPromise) {
    initPromise = initZstdWasm();
  }
  return initPromise;
}

const CONTEXT_OPS = {
  decompress: { create: createDCtx, free: freeDCtx },
  compress: { create: createCCtx, free: freeCCtx },
};

async function withZstdContext<Ctx, T>(
  ops: { create: () => Ctx; free: (ctx: Ctx) => void },
  fn: (ctx: Ctx, dict: Uint8Array) => T
): Promise<T> {
  await initCodec();
  const dict = getDictionary();
  const ctx = ops.create();
  try {
    return fn(ctx, dict);
  } finally {
    ops.free(ctx);
  }
}

/**
 * Decompress zstd-compressed bytes using the Bombe dictionary into a UTF-8 string.
 */
export async function decompressWithDict(compressed: Uint8Array): Promise<string> {
  return withZstdContext(CONTEXT_OPS.decompress, (dctx, dict) => {
    const decompressed = decompressUsingDict(dctx, compressed, dict);
    return new TextDecoder('utf-8').decode(decompressed);
  });
}

/**
 * Compress a UTF-8 string using the Bombe dictionary (level 22 by default).
 */
export async function compressWithDict(plainText: string, level = 22): Promise<Uint8Array> {
  return withZstdContext(CONTEXT_OPS.compress, (cctx, dict) => {
    const input = new TextEncoder().encode(plainText);
    return compressUsingDict(cctx, input, dict, level);
  });
}

// --- Braille encoding ---

/**
 * Extract bytes from Braille characters (U+2800..U+28FF) in the input text.
 */
export function brailleToBytes(text: string): Uint8Array {
  const matches = text.match(/[\u2800-\u28ff]/g) ?? [];
  return Uint8Array.from(matches, (c) => c.charCodeAt(0) - 0x2800);
}

/**
 * Encode bytes into Bombe's Braille format wrapped in 💣 ... 🛑.
 */
export function bytesToBraille(bytes: Uint8Array): string {
  const body = Array.from(bytes, (b) => String.fromCharCode(0x2800 + b)).join('');
  return `\u{1F4A3}${body}\u{1F6D1}`;
}
