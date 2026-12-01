import { decodeRegionType, REGION_TYPE } from '../model/rule';

const REGION_TYPE_NAMES: Record<number, string> = Object.fromEntries(
  Object.entries(REGION_TYPE).map(([name, code]) => [code, name]),
);

const VAR_NAMES = ['Χ', 'Ψ', 'Κ', 'Π', 'Η'] as const;

const GROUP_ICONS = ['∅', '❤️', '⏩', '🔥', '⭐', '🚀', '👻', '☣️'] as const;

export function formatGroup(group: number): string {
  return GROUP_ICONS[group] ?? String(group);
}

function getVarList(varMask: number): string[] {
  const vars: string[] = [];
  for (let i = 0; i < VAR_NAMES.length; i++) {
    if ((varMask & (1 << i)) !== 0) {
      vars.push(VAR_NAMES[i]);
    }
  }
  const extraBits = varMask & ~0x1f;
  if (extraBits !== 0) {
    vars.push(`0x${extraBits.toString(16)}`);
  }
  return vars;
}

export function formatVarMask(varMask: number): string {
  return getVarList(varMask).join(' + ');
}

function formatRegionExpr(varMask: number, value: number, offset = 0): string {
  const v = value + offset;
  const vars = getVarList(varMask);
  if (vars.length === 0) return String(v);
  const varExpr = vars.join('+');
  if (v === 0) return varExpr;
  return v > 0 ? `${varExpr}+${v}` : `${varExpr}-${Math.abs(v)}`;
}

export function formatRegionType(packed: number): string {
  const { varMask, type, value } = decodeRegionType(packed);
  const expr = (offset = 0) => formatRegionExpr(varMask, value, offset);

  switch (type) {
    case REGION_TYPE.NONE:
      return '?';
    case REGION_TYPE.EQUAL:
      return expr();
    case REGION_TYPE.LESS:
      return `${expr()}-`;
    case REGION_TYPE.MORE:
      return `${expr()}+`;
    case REGION_TYPE.NOTEQUAL:
      return `!${expr()}`;
    case REGION_TYPE.XOR1:
      return `${expr(0)}/${expr(1)}`;
    case REGION_TYPE.XOR2:
      return `${expr(0)}/${expr(2)}`;
    case REGION_TYPE.XOR3:
      return `${expr(0)}/${expr(3)}`;
    case REGION_TYPE.XOR11:
      return `${expr(0)}/${expr(1)}/${expr(2)}`;
    case REGION_TYPE.XOR22:
      return `${expr(0)}/${expr(2)}/${expr(4)}`;
    case REGION_TYPE.XOR222:
      return `${expr(0)}/${expr(2)}/${expr(4)}/${expr(6)}`;
    case REGION_TYPE.PARITY:
      return varMask === 0 && value === 0 ? '2*' : `${expr()}+2*`;
    case REGION_TYPE.SET: {
      return value === 0 ? '🧹' : value === 1 ? '💣' : String(value);
    }
    case REGION_TYPE.VISIBILITY: {
      return value === 1 ? '👁️' : value === 2 ? '🗑️' : String(value);
    }
    default: {
      const typeName = REGION_TYPE_NAMES[type] ?? `TYPE_${type}`;
      return varMask === 0 && value === 0 ? typeName : `${typeName}(${expr()})`;
    }
  }
}

export function formatBitmap(bitmap: number): string {
  return `${bitmap} (0b${(bitmap >>> 0).toString(2).padStart(4, '0')})`;
}

export function formatNonZeroSquareCounts(squareCounts: number[]): Array<{ index: number; mask: string; value: number }> {
  const entries: Array<{ index: number; mask: string; value: number }> = [];
  for (let i = 0; i < squareCounts.length; i++) {
    if (squareCounts[i] !== 0) {
      entries.push({
        index: i,
        mask: i.toString(2).padStart(4, '0'),
        value: squareCounts[i],
      });
    }
  }
  return entries;
}
