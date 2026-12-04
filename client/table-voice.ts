// Giọng đọc và tiếng cười cho Bầu Cua, Xì Dách.
import type { XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { diceSentence, handSentence } from '../src/shared/table-words';
import { playLaugh } from './laugh';
import { speak, voiceOn } from './voice';
import { lang, t } from './i18n';

const SPECIAL = /^(Xì bàng|Xì dách|Ngũ linh|Quắc)/;
// Câu ở hai trò này toàn từ ngắn nên đọc chậm hơn lô tô một chút.
const RATE = 0.85;
const say = (text: string): void => speak(text, RATE);

export function announceTable(view: RoomView, previous: RoomView | null): void {
  const round = view.table?.round;
  const before = previous?.table?.round;
  // Vừa vào phòng thì không đọc lại chuyện cũ.
  if (!round || !before || before.kind !== round.kind) return;
  if (round.kind === 'baucua' && before.kind === 'baucua') {
    if (round.phase === 'shaken' && before.phase !== 'shaken') say(t('Lắc xong rồi. Chờ mở bát.'));
    if (round.phase === 'opened' && before.phase !== 'opened') {
      say(diceSentence(round.dice!, lang));
    }
  } else if (round.kind === 'xidach' && before.kind === 'xidach') {
    announceXiDach(round, before);
  }
}

function announceXiDach(round: XiDachView, before: XiDachView): void {
  if (round.youCut && !before.youCut) return alertMe(t('Mời bạn kinh bài.'));

  // Những tụ vừa có kết quả đáng hô: xì bàng, xì dách, ngũ linh, quắc.
  const settled = new Set(before.seats.filter((s) => s.result).map((s) => s.id));
  const calls = round.seats.filter(
    (s) => s.result && !settled.has(s.id) && SPECIAL.test(s.result.label),
  );
  const dealerShown = !before.dealer.label ? round.dealer.label : null;
  const lines = calls.map((s) =>
    handSentence(
      s.tu ? t('{a} tụ {b}', { a: s.name, b: s.tu }) : s.name,
      s.result!.label,
      lang,
    ),
  );
  if (dealerShown && SPECIAL.test(dealerShown)) {
    lines.unshift(handSentence(t('Cái'), dealerShown, lang));
  }
  const busted = calls.some((s) => s.result!.label.startsWith('Quắc'));
  if (lines.length) {
    const text = lines.slice(0, 3).join(' ');
    // Có người quắc thì cười chọc quê trước rồi mới đọc.
    if (busted && voiceOn()) void playLaugh().then(() => say(text));
    else say(text);
  } else if (round.yourTurn && (!before.yourTurn || before.turn !== round.turn)) {
    alertMe(t('Tới lượt bạn rồi nha.'));
  }
}

function alertMe(text: string): void {
  navigator.vibrate?.(200);
  say(text);
}
