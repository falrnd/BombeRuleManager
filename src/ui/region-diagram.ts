import { html } from 'lit-html';
import type { BombeRule } from '../model/rule';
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

  return html`
    <table class="region-diagram" aria-label="領域図">
      <tbody>
        ${layout.map((row) => html`<tr>
          ${row.map((mask) => {
            if (mask === null) return html`<td class="region-spacer"></td>`;
            if (typeof mask === 'string') {
              const packed = rule.region_type[Number(mask[1]) - 1];
              const expression = packed === undefined ? mask : formatRegionType(packed);
              return html`<td class="mono region-label" title=${mask} aria-label=${`${mask}: ${expression}`}>
                ${expression}
              </td>`;
            }

            const raw = rule.square_counts[mask] ?? 0;
            if (mask === 0 && raw === 0) return html`<td class="region-spacer"></td>`;

            const condition = formatRegionType(raw);
            const regions = REGION_BITS
              .map((bit, index) => (mask & bit) !== 0 ? `R${index + 1}` : '')
              .filter(Boolean);
            const area = mask === 0 ? '領域外' : `${regions.join(' ∩ ')} のみ`;
            const label = raw === 0 ? area : `${area} / 条件 ${condition} (raw ${raw})`;

            return html`<td class="mono" title=${label} aria-label=${label}>
              ${condition}
            </td>`;
          })}
        </tr>`)}
      </tbody>
    </table>
  `;
}
