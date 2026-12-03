import { html } from 'lit-html';
import { decodeRegionType, REGION_TYPE, type BombeRule } from '../model/rule';
import { formatRegionType } from './format';

// Masks follow the observed Steam layout for four regions. Smaller layouts
// use the same left-to-right order, with mask 0 representing the outside.
type RegionCell = number | 'R1' | 'R2' | 'R3' | 'R4' | null;

const REGION_LAYOUTS: Readonly<Partial<Record<number, readonly (readonly RegionCell[])[]>>> = {
  1: [['R1'], [1]],
  2: [['R1', null, 'R2'], [1, 3, 2], [null, null, 0]],
  3: [
    ['R1', null, 'R2', null, null],
    [1, 3, 2, null, null],
    [5, 7, 6, 4, 'R3'],
  ],
  4: [
    ['R1', null, 'R2', null, null],
    [1, 3, 2, null, null],
    [5, 7, 6, 4, 'R3'],
    [13, 15, 14, 12, null],
    [9, 11, 10, 8, 'R4'],
  ],
};

const REGION_BITS = [1, 2, 4, 8];

export function renderRegionDiagram(rule: BombeRule) {
  const layout = REGION_LAYOUTS[rule.region_count];
  if (!layout) return null;

  const isVisibility = decodeRegionType(rule.apply_region_type).type === REGION_TYPE.VISIBILITY;
  const areaTargets = isVisibility ? 0 : rule.apply_region_bitmap;
  const regionTargets = isVisibility ? rule.apply_region_bitmap : 0;

  return html`
    <table class="region-diagram" aria-label="領域図">
      <tbody>
        ${layout.map((row) => html`<tr>
          ${row.map((mask) => {
            if (mask === null) return html`<td class="region-spacer"></td>`;
            if (typeof mask === 'string') {
              const index = Number(mask[1]) - 1;
              const packed = rule.region_type[index];
              const expression = packed === undefined ? mask : formatRegionType(packed);
              const isTarget = (regionTargets & (1 << index)) !== 0;
              const label = isTarget ? `${mask}: ${expression} / 行動対象` : `${mask}: ${expression}`;
              return html`<td
                class=${isTarget ? 'mono region-label region-target' : 'mono region-label'}
                title=${label}
                aria-label=${label}
              >
                ${expression}
              </td>`;
            }

            const raw = rule.square_counts[mask] ?? 0;
            const isTarget = (areaTargets & (1 << mask)) !== 0;
            if (mask === 0 && raw === 0 && !isTarget) return html`<td class="region-spacer"></td>`;

            const condition = formatRegionType(raw);
            const regions = REGION_BITS
              .map((bit, index) => (mask & bit) !== 0 ? `R${index + 1}` : '')
              .filter(Boolean);
            const area = mask === 0 ? '領域外' : `${regions.join(' ∩ ')} のみ`;
            const description = raw === 0 ? area : `${area} / 条件 ${condition} (raw ${raw})`;
            const label = isTarget ? `${description} / 行動対象` : description;

            return html`<td class=${isTarget ? 'mono region-target' : 'mono'} title=${label} aria-label=${label}>
              ${condition}
            </td>`;
          })}
        </tr>`)}
      </tbody>
    </table>
  `;
}
