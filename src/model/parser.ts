import { decodeToJsonString, encodeFromJsonString } from '../codec/codec';
import type { BombeRule, RuleDocument } from './rule';

export class RuleParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleParseError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertNumberField(obj: Record<string, unknown>, key: string, index: number): void {
  if (typeof obj[key] !== 'number' || !Number.isFinite(obj[key])) {
    throw new RuleParseError(`Rule[${index}]: "${key}" must be a finite number`);
  }
}

function assertNumberArrayField(obj: Record<string, unknown>, key: string, index: number): void {
  const value = obj[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'number' || !Number.isFinite(item))) {
    throw new RuleParseError(`Rule[${index}]: "${key}" must be an array of finite numbers`);
  }
}

function validateAndCloneRule(raw: unknown, index: number): BombeRule {
  if (!isPlainObject(raw)) {
    throw new RuleParseError(`Rule[${index}] must be an object`);
  }

  assertNumberField(raw, 'region_count', index);
  assertNumberArrayField(raw, 'region_type', index);
  assertNumberArrayField(raw, 'square_counts', index);
  assertNumberField(raw, 'apply_region_type', index);
  assertNumberField(raw, 'apply_region_bitmap', index);
  assertNumberField(raw, 'priority', index);
  assertNumberField(raw, 'paused', index);
  assertNumberField(raw, 'group', index);

  for (const optNumKey of [
    'neg_reg_count',
    'if_reg_count',
    'apply_if_region_type',
    'neg_apply_region_bitmap',
  ] as const) {
    if (raw[optNumKey] !== undefined && (typeof raw[optNumKey] !== 'number' || !Number.isFinite(raw[optNumKey]))) {
      throw new RuleParseError(`Rule[${index}]: "${optNumKey}" must be a finite number when present`);
    }
  }

  if (raw.comment !== undefined && typeof raw.comment !== 'string') {
    throw new RuleParseError(`Rule[${index}]: "comment" must be a string when present`);
  }

  return {
    ...raw,
    region_type: [...(raw.region_type as number[])],
    square_counts: [...(raw.square_counts as number[])],
  } as BombeRule;
}

export function stripClipboardHeader(text: string): string {
  const braceIndex = text.indexOf('{');
  if (braceIndex === -1) {
    throw new RuleParseError('No JSON object found in input');
  }
  return text.slice(braceIndex);
}

export function parseRuleJson(text: string): RuleDocument {
  const jsonPart = stripClipboardHeader(text);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonPart);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new RuleParseError(`Invalid JSON: ${message}`);
  }

  if (!isPlainObject(parsed)) {
    throw new RuleParseError('Root JSON value must be an object');
  }

  const { rules: rawRules, rule: rawRule, ...rest } = parsed;
  const extra = Object.keys(rest).length > 0 ? rest : undefined;

  if (rawRules !== undefined) {
    if (!Array.isArray(rawRules)) {
      throw new RuleParseError('"rules" must be an array');
    }
    return {
      kind: 'rules',
      rules: rawRules.map((item, i) => validateAndCloneRule(item, i)),
      ...(extra ? { extra } : {}),
    };
  }

  if (rawRule !== undefined) {
    return {
      kind: 'rule',
      rules: [validateAndCloneRule(rawRule, 0)],
      ...(extra ? { extra } : {}),
    };
  }

  throw new RuleParseError('Root JSON object must contain "rules" or "rule"');
}

export function serializeRuleJson(doc: RuleDocument): string {
  const base = doc.extra ? { ...doc.extra } : {};
  if (doc.kind === 'rule' && doc.rules.length === 1) {
    return JSON.stringify({ ...base, rule: doc.rules[0] });
  }
  return JSON.stringify({ ...base, rules: doc.rules });
}

export async function parseClipboardRules(clipboardText: string): Promise<RuleDocument> {
  const jsonText = await decodeToJsonString(clipboardText);
  return parseRuleJson(jsonText);
}

export async function serializeClipboardRules(
  doc: RuleDocument,
  options?: { title?: string; compress?: boolean; level?: number },
): Promise<string> {
  const jsonText = serializeRuleJson(doc);
  const defaultTitle = doc.kind === 'rule' && doc.rules.length === 1 ? 'Rule' : `Rules (${doc.rules.length})`;
  return encodeFromJsonString(jsonText, {
    ...options,
    title: options?.title ?? defaultTitle,
  });
}
