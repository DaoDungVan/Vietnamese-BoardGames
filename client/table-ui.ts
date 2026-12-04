// Mảnh giao diện dùng chung cho hai trò có cái.
import { MAX_STAKE, STAKES } from '../src/shared/games';
import { $ } from './dom';
import { t } from './i18n';

export function onClick(id: string, action: () => void): void {
  $(id).addEventListener('click', action);
}

// Luôn ghi ra số, kể cả 0: "+5", "−8", "0".
export function formatDelta(delta: number): string {
  if (delta === 0) return '0';
  return delta > 0 ? `+${delta}` : `−${-delta}`;
}

// "thắng 5 điểm" / "thua 5 điểm" / "được 0 điểm".
export function pointsText(delta: number): string {
  if (delta === 0) return t('được 0 điểm');
  return delta > 0 ? t('thắng {a} điểm', { a: delta }) : t('thua {a} điểm', { a: -delta });
}

export function setResult(element: HTMLElement, delta: number | null): void {
  element.hidden = delta === null;
  if (delta === null) return;
  element.textContent = t('Bạn {a}', { a: pointsText(delta) });
  element.classList.toggle('plus', delta > 0);
  element.classList.toggle('minus', delta < 0);
}

export interface StakePicker {
  value(): number;
  select(amount: number): void;
}

// Nút 2, 5, 10 và ô tự nhập. onPick được gọi khi người dùng chọn một mức.
export function stakePicker(
  container: HTMLElement,
  onPick: (amount: number) => void,
  initial = 0,
  short = false,
): StakePicker {
  let amount = initial;
  const buttons = STAKES.map((stake) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = short ? String(stake) : t('{a} điểm', { a: stake });
    button.dataset.stake = String(stake);
    return button;
  });
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '1';
  input.max = String(MAX_STAKE);
  input.inputMode = 'numeric';
  input.placeholder = t('Số khác');
  input.setAttribute('aria-label', t('Tự nhập số điểm'));
  container.replaceChildren(...buttons, input);

  const select = (next: number): void => {
    amount = next;
    buttons.forEach((b) => b.classList.toggle('selected', Number(b.dataset.stake) === next));
    const custom = next > 0 && !STAKES.includes(next);
    input.classList.toggle('selected', custom);
    if (document.activeElement !== input) input.value = custom ? String(next) : '';
  };
  const pick = (next: number): void => {
    select(next);
    onPick(next);
  };
  buttons.forEach((button) =>
    button.addEventListener('click', () => pick(Number(button.dataset.stake))),
  );
  input.addEventListener('change', () => {
    const typed = Math.floor(Number(input.value));
    if (typed >= 1) pick(Math.min(typed, MAX_STAKE));
  });
  select(initial);
  return { value: () => amount, select };
}
