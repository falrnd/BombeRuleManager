import './style.css';
import { html, render } from 'lit-html';
import { live } from 'lit-html/directives/live.js';
import { parseClipboardRules } from './model/parser';
import { isSpecialRule, type BombeRule, type RuleDocument } from './model/rule';
import sampleRulesText from './model/__fixtures__/multi-rules.json?raw';
import { formatBitmap, formatGroup, formatNonZeroSquareCounts, formatRegionType } from './ui/format';

interface AppState {
  inputText: string;
  doc: RuleDocument | null;
  error: string | null;
  loading: boolean;
}

const state: AppState = {
  inputText: '',
  doc: null,
  error: null,
  loading: false,
};

const app = document.getElementById('app');

async function handleParse(text = state.inputText): Promise<void> {
  state.inputText = text;
  if (!text.trim()) {
    state.doc = null;
    state.error = null;
    renderApp();
    return;
  }

  state.loading = true;
  state.error = null;
  renderApp();

  try {
    state.doc = await parseClipboardRules(text);
  } catch (err) {
    state.doc = null;
    state.error = err instanceof Error ? err.message : String(err);
  } finally {
    state.loading = false;
    renderApp();
  }
}

async function handlePasteClipboard(): Promise<void> {
  try {
    const text = await navigator.clipboard.readText();
    await handleParse(text);
  } catch (err) {
    state.error = `クリップボード読み取りに失敗しました: ${err instanceof Error ? err.message : String(err)}`;
    renderApp();
  }
}

function handleLoadSample(): void {
  void handleParse(sampleRulesText);
}

function handleClear(): void {
  state.inputText = '';
  state.doc = null;
  state.error = null;
  renderApp();
}

function renderRuleRow(rule: BombeRule, index: number) {
  const special = isSpecialRule(rule);
  const nonZeroSquares = formatNonZeroSquareCounts(rule.square_counts);
  const rowClass = [rule.paused ? 'paused' : '', special ? 'special' : ''].filter(Boolean).join(' ');

  return html`
    <tr class=${rowClass}>
      <td class="mono">${index}</td>
      <td title=${`group=${rule.group}`}>${formatGroup(rule.group)}</td>
      <td class="mono">${rule.priority}</td>
      <td class="mono">${rule.paused ? '🚫' : ''}</td>
      <td class="mono">${rule.region_count}</td>
      <td class="mono">
        ${formatRegionType(rule.apply_region_type)}
        <span class="muted">[${rule.apply_region_type}]</span>
        ${rule.apply_if_region_type !== undefined
          ? html`<div>if: ${formatRegionType(rule.apply_if_region_type)}</div>`
          : ''}
      </td>
      <td>
        <ul class="list">
          ${rule.region_type.map(
            (packed, i) => html`
              <li class="mono">R${i + 1}: ${formatRegionType(packed)} <span class="muted">[${packed}]</span></li>
            `,
          )}
        </ul>
      </td>
      <td>
        ${nonZeroSquares.length === 0
          ? html`<span class="mono muted">all 0</span>`
          : html`
              <ul class="list">
                ${nonZeroSquares.map(
                  (e) => html`<li class="mono">[${e.index} / ${e.mask}] = ${e.value}</li>`,
                )}
              </ul>
            `}
      </td>
      <td class="mono">
        ${formatBitmap(rule.apply_region_bitmap)}
        ${rule.neg_apply_region_bitmap !== undefined
          ? html`<div>neg: ${formatBitmap(rule.neg_apply_region_bitmap)}</div>`
          : ''}
      </td>
      <td class="mono">
        ${special
          ? `YES (neg=${rule.neg_reg_count ?? 0}, if=${rule.if_reg_count ?? 0})`
          : html`<span class="muted">no</span>`}
      </td>
      <td>${rule.comment ?? html`<span class="muted">-</span>`}</td>
    </tr>
  `;
}

function renderApp(): void {
  if (!app) return;

  const template = html`
    <main>
      <h1>[WIP] Bombe Rule Manager (Data Model View)</h1>

      <section class="controls">
        <textarea
          .value=${live(state.inputText)}
          @input=${(e: Event) => {
            state.inputText = (e.target as HTMLTextAreaElement).value;
          }}
          placeholder="Bombe からコピーしたテキスト（💣...🛑 圧縮形式 / Bombe Rules (...):{...} 平文 / JSON）を貼り付け"
        ></textarea>

        <div class="actions">
          <button type="button" @click=${() => void handleParse()} ?disabled=${state.loading}>
            ${state.loading ? '解析中...' : '解析して表示'}
          </button>
          <button type="button" @click=${() => void handlePasteClipboard()} ?disabled=${state.loading}>
            クリップボードから貼り付け
          </button>
          <button type="button" @click=${handleLoadSample} ?disabled=${state.loading}>
            サンプル読込
          </button>
          <button type="button" @click=${handleClear} ?disabled=${state.loading}>クリア</button>

          ${state.doc
            ? html`<span class="status">
                読み込み: <strong>${state.doc.rules.length}</strong> 件 (kind: <code>${state.doc.kind}</code>)
              </span>`
            : ''}
        </div>
      </section>

      ${state.error ? html`<div class="error">${state.error}</div>` : ''}

      ${state.doc
        ? html`
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>タグ</th>
                    <th>優先順位</th>
                    <th>ポーズ</th>
                    <th>領域</th>
                    <th>行動</th>
                    <th>region_type</th>
                    <th>square_counts (≠0)</th>
                    <th>apply_region_bitmap</th>
                    <th>special</th>
                    <th>コメント</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.doc.rules.map((rule, index) => renderRuleRow(rule, index))}
                </tbody>
              </table>
            </div>
          `
        : ''}
    </main>
  `;

  render(template, app);
}

renderApp();
