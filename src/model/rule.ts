// Values match CharlieBrej/Bombe Grid.h RegionType::Type enum
// Steam build 2025-08-07 corresponds to commit 40b8891c0a0ca179a3bf2885ec2ab717ec3eee5c.
// NOTE: upstream HEAD (40bbb29, 2026-10) deleted XOR2 and renumbered everything after MORE.
//       This enum follows the Steam version where XOR2 still exists.
export const REGION_TYPE = {
  NONE: 0,
  EQUAL: 1,
  LESS: 2,
  MORE: 3,
  XOR2: 4,
  XOR3: 5,
  XOR22: 6,
  XOR222: 7,
  NOTEQUAL: 8,
  PARITY: 9,
  XOR1: 10,
  XOR11: 11,
  PRIME: 12,
  TRIANGLE: 13,
  POW2: 14,
  FIBONACCI: 15,
  BOX: 16,
  SET: 100,
  VISIBILITY: 101,
} as const;

export type RegionTypeCode = (typeof REGION_TYPE)[keyof typeof REGION_TYPE];

export interface DecodedRegionType {
  varMask: number;
  type: number;
  value: number;
}

export function decodeRegionType(packed: number): DecodedRegionType {
  const varMask = (packed >>> 16) & 0xff;
  const type = (packed >>> 8) & 0xff;
  // value is stored in the low 8 bits as a signed int8
  const value = ((packed & 0xff) << 24) >> 24;
  return { varMask, type, value };
}

export function encodeRegionType({ varMask, type, value }: DecodedRegionType): number {
  return ((varMask & 0xff) << 16) | ((type & 0xff) << 8) | (value & 0xff);
}

export interface BombeRule {
  region_count: number;
  neg_reg_count?: number;
  if_reg_count?: number;
  region_type: number[];
  square_counts: number[];
  apply_region_type: number;
  apply_if_region_type?: number;
  apply_region_bitmap: number;
  neg_apply_region_bitmap?: number;
  priority: number;
  paused: number;
  group: number;
  comment?: string;
  [key: string]: unknown;
}

export interface RuleDocument {
  kind: 'rule' | 'rules';
  rules: BombeRule[];
  extra?: Record<string, unknown>;
}

export function isSpecialRule(rule: BombeRule): boolean {
  return (rule.neg_reg_count ?? 0) > 0 || (rule.if_reg_count ?? 0) > 0;
}
