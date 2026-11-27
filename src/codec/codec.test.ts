import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DICTIONARY_SHA256,
  DICTIONARY_SIZE,
  getDictionary,
} from './dictionary';
import {
  brailleToBytes,
  bytesToBraille,
  decodeToJsonString,
  encodeFromJsonString,
} from './codec';

describe('Dictionary', () => {
  it('matches expected size and SHA-256 hash', () => {
    const dict = getDictionary();
    expect(dict.length).toBe(DICTIONARY_SIZE);
    const hash = crypto.createHash('sha256').update(dict).digest('hex');
    expect(hash.toLowerCase()).toBe(DICTIONARY_SHA256.toLowerCase());
  });
});

describe('Braille encoding', () => {
  it('round-trips arbitrary bytes through Braille', () => {
    const original = new Uint8Array([0, 1, 42, 127, 128, 255]);
    const braille = bytesToBraille(original);
    expect(braille.startsWith('\u{1F4A3}')).toBe(true);
    expect(braille.endsWith('\u{1F6D1}')).toBe(true);
    const decoded = brailleToBytes(braille);
    expect(decoded).toEqual(original);
  });
});

describe('Codec with real Bombe data', () => {
  const rawPath = path.resolve('private/myrule/raw.txt');
  const rawJsonPath = path.resolve('private/myrule/raw_json.txt');
  const pureJsonPath = path.resolve('private/myrule/json.json');

  const hasSampleFiles =
    fs.existsSync(rawPath) &&
    fs.existsSync(rawJsonPath) &&
    fs.existsSync(pureJsonPath);

  it.skipIf(!hasSampleFiles)('decodes raw.txt to match json.json', async () => {
    const rawText = fs.readFileSync(rawPath, 'utf-8');
    const expectedJson = JSON.parse(fs.readFileSync(pureJsonPath, 'utf-8'));

    const decodedStr = await decodeToJsonString(rawText);
    const decodedObj = JSON.parse(decodedStr);
    expect(decodedObj).toEqual(expectedJson);
  });

  it.skipIf(!hasSampleFiles)('decodes raw_json.txt (plaintext with header) to match json.json', async () => {
    const rawJsonText = fs.readFileSync(rawJsonPath, 'utf-8');
    const expectedJson = JSON.parse(fs.readFileSync(pureJsonPath, 'utf-8'));

    const decodedStr = await decodeToJsonString(rawJsonText);
    const decodedObj = JSON.parse(decodedStr);
    expect(decodedObj).toEqual(expectedJson);
  });

  it.skipIf(!hasSampleFiles)('round-trips json.json through compressed Braille format', async () => {
    const pureJsonStr = fs.readFileSync(pureJsonPath, 'utf-8');
    const expectedJson = JSON.parse(pureJsonStr);

    const encoded = await encodeFromJsonString(pureJsonStr, { title: 'Rules (103)', compress: true });
    expect(encoded.startsWith('Bombe Rules (103):\n\u{1F4A3}')).toBe(true);

    const redecodedStr = await decodeToJsonString(encoded);
    expect(JSON.parse(redecodedStr)).toEqual(expectedJson);
  });
});
