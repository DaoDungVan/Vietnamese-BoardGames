// Màn chờ: danh sách người chơi, số tờ của ván, chọn tờ.
import type { RoomView } from '../src/shared/protocol';
import { enterItems, glow } from './animations';
import { fillAvatar } from './avatar';
import { $ } from './dom';
import { buildSheet } from './sheet';
import { t } from './i18n';

const AVATAR_COLORS = ['#b3392f', '#2f7d4f', '#2b6cb0', '#7b4ea3', '#b8660f', '#1d7a7c'];

function element(className: string, text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

export function renderWaiting(view: RoomView, previous: RoomView | null): void {
  renderPlayers(view, previous);
  renderMode(view);
  renderChoices(view);

  $('start-btn').hidden = !view.isHost;
  $('wait-msg').textContent = view.isHost
    ? view.event?.started
      ? t('Bấm Bắt đầu để quay ván tiếp theo.')
      : t('Gửi mã hoặc link cho bạn bè, rồi bấm Bắt đầu.')
    : t('Chờ chủ phòng bắt đầu...');
}

export function renderPlayers(
  view: RoomView,
  previous: RoomView | null,
  listId = 'player-list',
  countId = 'player-count',
): void {
  const items = view.players.map((player, index) => {
    const li = document.createElement('li');
    const avatar = element('avatar', '');
    fillAvatar(avatar, player.name, player.avatar);
    avatar.style.background = AVATAR_COLORS[index % AVATAR_COLORS.length];
    li.append(avatar, element('player-name', player.name));
    li.classList.toggle('offline', !player.online);
    // Tên trong phòng không trùng nên so tên là đủ.
    const round = view.table?.round;
    li.classList.toggle('turn', round?.kind === 'ghepmuoi' && round.turn === player.name);
    if (player.out) li.append(element('offline-tag', t('Đã Kinh')));
    if (!player.online) li.append(element('offline-tag', t('Tạm rớt mạng')));
    else if (view.game === 'loto' && view.sheetCount === 1) {
      li.append(element('offline-tag', player.chosen ? t('Đã chọn tờ') : t('Chưa chọn')));
    }
    if (view.game !== 'loto' && player.isCai) li.append(element('host-tag', t('Cái')));
    else if (player.online) appendTu(li, view, player.name);
    if (player.isHost) li.append(element('host-tag', t('Chủ phòng')));
    return li;
  });
  $(listId).replaceChildren(...items);
  $(countId).textContent = String(items.length);
  // Chỉ animate người mới vào.
  enterItems(items.slice(previous?.players.length ?? 0));
  glow($(listId).querySelector<HTMLElement>('li.turn'));
}

// Xì dách lúc đặt điểm: ghi cạnh tên ai đã chọn tụ (tên trong phòng không trùng).
function appendTu(li: HTMLElement, view: RoomView, name: string): void {
  const round = view.table?.round;
  if (round?.kind !== 'xidach' || round.phase !== 'betting') return;
  const bets = round.seats.filter((seat) => seat.name === name).map((seat) => seat.bet);
  li.append(
    bets.length
      ? element('offline-tag picked', t('{a} tụ · {b} điểm', { a: bets.length, b: bets.join(' + ') }))
      : element('offline-tag', t('Chưa chọn tụ')),
  );
}

// Chủ phòng bấm chọn, người khác chỉ xem.
function renderMode(view: RoomView): void {
  $('count-buttons').hidden = !view.isHost;
  $('count-buttons')
    .querySelectorAll<HTMLElement>('button')
    .forEach((button) => {
      const selected = Number(button.dataset.count) === view.sheetCount;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  $('count-text').textContent = view.isHost ? '' : t('{a} tờ', { a: view.sheetCount });
}

// Ván 1 tờ: xem cả hai tờ rồi chọn một tờ.
function renderChoices(view: RoomView): void {
  const single = view.sheetCount === 1;
  $('choose-box').hidden = !single;
  if (!single) return;
  const container = $('choose-sheets');
  if (!container.children.length) {
    const choices = view.sheets.map((sheet, index) => {
      const choice = document.createElement('div');
      choice.className = 'choice';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-big';
      button.dataset.sheet = String(index);
      choice.append(button, buildSheet(sheet, index));
      return choice;
    });
    container.append(...choices);
  }
  Array.from(container.children).forEach((choice, index) => {
    const selected = view.chosen === index;
    choice.classList.toggle('selected', selected);
    const button = choice.querySelector('button') as HTMLButtonElement;
    button.classList.toggle('btn-primary', selected);
    button.classList.toggle('btn-outline', !selected);
    button.textContent = selected ? t('Đã chọn tờ {a}', { a: index + 1 }) : t('Chọn tờ {a}', { a: index + 1 });
  });
}
