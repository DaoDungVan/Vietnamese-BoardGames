// Giọng đọc cho Bầu Cua, Xì Dách, Ghép Mười.
import type { GmView, XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { diceSentence, handSentence } from '../src/shared/table-words';
import { speak } from './voice';
import { lang, say } from './i18n';

const SPECIAL = /^(Xì bàng|Xì dách|Ngũ linh|Quắc)/;
// Câu ở hai trò này toàn từ ngắn nên đọc chậm hơn lô tô một chút.
const RATE = 0.85;
const read = (text: string): void => speak(text, RATE);

export function announceTable(view: RoomView, previous: RoomView | null): void {
  const round = view.table?.round;
  const before = previous?.table?.round;
  // Vừa vào phòng thì không đọc lại chuyện cũ.
  if (!round || !before || before.kind !== round.kind) return;
  if (round.kind === 'baucua' && before.kind === 'baucua') {
    if (round.phase === 'shaken' && before.phase !== 'shaken') read(say('Lắc xong rồi. Chờ mở bát.'));
    if (round.phase === 'opened' && before.phase !== 'opened') {
      read(diceSentence(round.dice!, lang));
    }
  } else if (round.kind === 'xidach' && before.kind === 'xidach') {
    announceXiDach(round, before);
  } else if (round.kind === 'ghepmuoi' && before.kind === 'ghepmuoi') {
    announceGhepMuoi(round, before);
  }
}

function announceGhepMuoi(round: GmView, before: GmView): void {
  if (round.winner && !before.winner) read(say('{a} thắng ván này!', { a: round.winner }));
  else if (round.yourTurn && !before.yourTurn) alertMe(say('Tới lượt bạn rồi nha.'));
}

function announceXiDach(round: XiDachView, before: XiDachView): void {
  if (round.youCut && !before.youCut) return alertMe(say('Mời bạn kinh bài.'));

  // Những tụ vừa có kết quả đáng hô: xì bàng, xì dách, ngũ linh, quắc.
  const settled = new Set(before.seats.filter((s) => s.result).map((s) => s.id));
  const calls = round.seats.filter(
    (s) => s.result && !settled.has(s.id) && SPECIAL.test(s.result.label),
  );
  const dealerShown = !before.dealer.label ? round.dealer.label : null;
  const lines = calls.map((s) =>
    handSentence(
      s.tu ? say('{a} tụ {b}', { a: s.name, b: s.tu }) : s.name,
      s.result!.label,
      lang,
    ),
  );
  if (dealerShown && SPECIAL.test(dealerShown)) {
    lines.unshift(handSentence(say('Cái'), dealerShown, lang));
  }
  if (lines.length) {
    read(lines.slice(0, 3).join(' '));
  } else if (round.yourTurn && (!before.yourTurn || before.turn !== round.turn)) {
    alertMe(say('Tới lượt bạn rồi nha.'));
  }
}

function alertMe(text: string): void {
  navigator.vibrate?.(200);
  read(text);
}
