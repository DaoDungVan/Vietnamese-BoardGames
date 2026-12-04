// Giọng đọc và tiếng cười cho Bầu Cua, Xì Dách.
import { FACE_NAMES, XiDachView } from '../src/shared/games';
import type { RoomView } from '../src/shared/protocol';
import { playLaugh } from './laugh';
import { speak, voiceOn } from './voice';

const SPECIAL = /^(Xì bàng|Xì dách|Ngũ linh|Quắc)/;

export function announceTable(view: RoomView, previous: RoomView | null): void {
  const round = view.table?.round;
  const before = previous?.table?.round;
  // Vừa vào phòng hoặc vừa đổi trò thì không đọc lại chuyện cũ.
  if (!round || !before || before.kind !== round.kind) return;
  if (round.kind === 'baucua' && before.kind === 'baucua') {
    if (round.phase === 'shaken' && before.phase !== 'shaken') speak('Lắc xong, mở bát nè!');
    if (round.phase === 'opened' && before.phase !== 'opened') {
      speak(`${round.dice!.map((d) => FACE_NAMES[d]).join(', ')}!`);
    }
  } else if (round.kind === 'xidach' && before.kind === 'xidach') {
    announceXiDach(round, before);
  }
}

function announceXiDach(round: XiDachView, before: XiDachView): void {
  if (round.youCut && !before.youCut) return alertMe('Mời bạn kinh bài');

  // Những tụ vừa có kết quả đáng hô: xì bàng, xì dách, ngũ linh, quắc.
  const settled = new Set(before.seats.filter((s) => s.result).map((s) => s.id));
  const calls = round.seats.filter(
    (s) => s.result && !settled.has(s.id) && SPECIAL.test(s.result.label),
  );
  const dealerShown = !before.dealer.label ? round.dealer.label : null;
  const lines = calls.map((s) => `${s.name} ${s.result!.label.replace(/ \d+$/, '')}!`);
  if (dealerShown && SPECIAL.test(dealerShown)) {
    lines.unshift(`Cái ${dealerShown.replace(/ \d+$/, '')}!`);
  }
  const busted = calls.some((s) => s.result!.label.startsWith('Quắc'));
  if (lines.length) {
    const text = lines.slice(0, 3).join(' ');
    // Có người quắc thì cười chọc quê trước rồi mới đọc.
    if (busted && voiceOn()) void playLaugh().then(() => speak(text));
    else speak(text);
  } else if (round.yourTurn && !before.yourTurn) {
    alertMe('Tới lượt bạn');
  }
}

function alertMe(text: string): void {
  navigator.vibrate?.(200);
  speak(text);
}
