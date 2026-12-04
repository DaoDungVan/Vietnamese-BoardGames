// Dựng một tờ dò: 3 khối × 3 hàng × 9 cột, giữa các khối là dải chữ.
import type { Sheet } from '../src/shared/protocol';
import { t } from './i18n';

const BLOCK_ROWS = 3;
// Chữ trên dải ngăn giữa các khối, theo kiểu tờ dò giấy.
const BANDS = [t('Mỹ Phong Quán'), t('Số lớn'), t('Mã Đáo Thành Công')];

function band(text: string, className = ''): HTMLDivElement {
  const element = document.createElement('div');
  element.className = `band ${className}`.trim();
  element.textContent = text;
  return element;
}

function numberCell(n: number | null): HTMLTableCellElement {
  const td = document.createElement('td');
  if (n === null) {
    td.className = 'empty';
    return td;
  }
  td.className = 'num';
  td.dataset.number = String(n);
  const label = document.createElement('span');
  label.textContent = String(n);
  td.appendChild(label);
  return td;
}

export function buildSheet(sheet: Sheet, index: number): HTMLElement {
  const paper = document.createElement('article');
  paper.className = `sheet sheet-${sheet.color}`;
  paper.setAttribute('aria-label', t('Tờ dò số {a}', { a: index + 1 }));
  for (let start = 0; start < sheet.rows.length; start += BLOCK_ROWS) {
    const block = start / BLOCK_ROWS;
    paper.append(band(BANDS[block], block === 2 ? 'band-script' : ''));
    const table = document.createElement('table');
    sheet.rows.slice(start, start + BLOCK_ROWS).forEach((row) => {
      const tr = document.createElement('tr');
      tr.append(...row.map(numberCell));
      table.appendChild(tr);
    });
    paper.append(table);
  }
  paper.append(band(t('Tờ {a} · Đủ 5 số một hàng ngang là Kinh', { a: index + 1 }), 'band-foot'));
  // Chỉ hiện khi tờ bị khóa (ván 1 tờ).
  paper.append(band(t('Tờ {a} đã khóa trong ván này', { a: index + 1 }), 'band-locked'));
  return paper;
}
