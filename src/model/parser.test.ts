import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseClipboardRules, parseRuleJson, serializeClipboardRules, serializeRuleJson } from './parser';
import { decodeRegionType, encodeRegionType, isSpecialRule, REGION_TYPE } from './rule';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
const FIXTURES = resolve(import.meta.dirname, '__fixtures__');

function readFixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8');
}

const SAMPLE_DIR = resolve(process.cwd(), 'private/myrule');
const HAS_SAMPLES =
  existsSync(resolve(SAMPLE_DIR, 'json.json')) &&
  existsSync(resolve(SAMPLE_DIR, 'raw_json.txt')) &&
  existsSync(resolve(SAMPLE_DIR, 'raw.txt'));

// ---------------------------------------------------------------------------
// region_type のパック・アンパック
// ---------------------------------------------------------------------------
describe('region_type encoding', () => {
  it('round-trips including signed int8 values', () => {
    const cases = [
      { varMask: 0, type: REGION_TYPE.EQUAL, value: 2 },
      { varMask: 0, type: REGION_TYPE.SET, value: 0 },
      { varMask: 0, type: REGION_TYPE.SET, value: 1 },
      { varMask: 3, type: REGION_TYPE.LESS, value: -1 },
      { varMask: 0x1f, type: REGION_TYPE.MORE, value: -128 },
      { varMask: 1, type: REGION_TYPE.NONE, value: 127 },
    ];
    for (const c of cases) {
      expect(decodeRegionType(encodeRegionType(c))).toEqual(c);
    }
  });

  it('decodes sample value 256 as EQUAL, value=0', () => {
    expect(decodeRegionType(256)).toEqual({ varMask: 0, type: REGION_TYPE.EQUAL, value: 0 });
  });

  it('decodes sample value 25600 as SET, value=0 (safe)', () => {
    expect(decodeRegionType(25600)).toEqual({ varMask: 0, type: REGION_TYPE.SET, value: 0 });
  });
});

// ---------------------------------------------------------------------------
// 特殊ルール判定
// ---------------------------------------------------------------------------
describe('isSpecialRule', () => {
  it('returns false for normal rules, true for neg/if_then rules', () => {
    const normal = JSON.parse(readFixture('single-rule.json')).rule;
    expect(isSpecialRule(normal)).toBe(false);

    expect(isSpecialRule({ ...normal, neg_reg_count: 1 })).toBe(true);
    expect(isSpecialRule({ ...normal, if_reg_count: 2 })).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// fixture JSON のパースと往復
// ---------------------------------------------------------------------------
describe('parse and round-trip fixtures', () => {
  it('single rule document', () => {
    const text = readFixture('single-rule.json');
    const doc = parseRuleJson(text);

    expect(doc.kind).toBe('rule');
    expect(doc.rules).toHaveLength(1);
    expect(doc.rules[0].comment).toBe('R1 == 0 → safe');
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(JSON.parse(text));
  });

  it('multi-rule document', () => {
    const text = readFixture('multi-rules.json');
    const doc = parseRuleJson(text);

    expect(doc.kind).toBe('rules');
    expect(doc.rules).toHaveLength(3);
    expect(doc.rules[1].region_count).toBe(2);
    expect(doc.rules[2].paused).toBe(1);
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(JSON.parse(text));
  });

  it('preserves unknown fields on both root and rules', () => {
    const text = readFixture('with-unknown-fields.json');
    const doc = parseRuleJson(text);

    expect(doc.extra).toEqual({ version: 42 });
    expect(doc.rules[0].future_field).toBe(true);
    expect(doc.rules[0].nested_extra).toEqual({ a: 1 });
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(JSON.parse(text));
  });

  it('parses text with Bombe clipboard header', () => {
    const text = readFixture('with-header.txt');
    const doc = parseRuleJson(text);

    expect(doc.kind).toBe('rules');
    expect(doc.rules).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// private/myrule/ を使った実データ往復
// ---------------------------------------------------------------------------
describe.skipIf(!HAS_SAMPLES)('real sample data round-trip', () => {
  it('json.json parses as 103 rules and round-trips losslessly', () => {
    const text = readFileSync(resolve(SAMPLE_DIR, 'json.json'), 'utf8');
    const doc = parseRuleJson(text);

    expect(doc.kind).toBe('rules');
    expect(doc.rules).toHaveLength(103);
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(JSON.parse(text));
  });

  it('raw_json.txt (header付き平文) produces the same rules as json.json', () => {
    const headerText = readFileSync(resolve(SAMPLE_DIR, 'raw_json.txt'), 'utf8');
    const expected = JSON.parse(readFileSync(resolve(SAMPLE_DIR, 'json.json'), 'utf8'));
    const doc = parseRuleJson(headerText);

    expect(doc.rules).toHaveLength(103);
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(expected);
  });

  it('raw.txt (compressed) round-trips through clipboard parse/serialize', async () => {
    const compressed = readFileSync(resolve(SAMPLE_DIR, 'raw.txt'), 'utf8');
    const expected = JSON.parse(readFileSync(resolve(SAMPLE_DIR, 'json.json'), 'utf8'));

    const doc = await parseClipboardRules(compressed);
    expect(doc.rules).toHaveLength(103);
    expect(JSON.parse(serializeRuleJson(doc))).toEqual(expected);

    // 平文で再出力して再パース
    const plain = await serializeClipboardRules(doc, { compress: false });
    expect(plain.startsWith('Bombe Rules (103):\n{')).toBe(true);
    const fromPlain = await parseClipboardRules(plain);
    expect(fromPlain.rules).toEqual(doc.rules);

    // 圧縮で再出力して再パース
    const recompressed = await serializeClipboardRules(doc, { compress: true });
    expect(recompressed.startsWith('Bombe Rules (103):\n💣')).toBe(true);
    const fromRecompressed = await parseClipboardRules(recompressed);
    expect(fromRecompressed.rules).toEqual(doc.rules);
  });
});
