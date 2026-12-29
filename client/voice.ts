// Giọng đọc bằng Web Speech API có sẵn trong trình duyệt, không gọi dịch vụ ngoài.
// Cần thiết bị có giọng tiếng Việt.
import type { RoomView } from '../src/shared/protocol';
import { currentLine } from './caller-line';
import { $ } from './dom';
import { lang, say, sayNote, spokenNumber, t } from './i18n';

const STORAGE_KEY = 'loto-voice';
const synth: SpeechSynthesis | undefined = window.speechSynthesis;
let enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
let unlocked = false;

// undefined: chưa biết danh sách giọng; null: máy không có giọng tiếng Việt.
// Chọn tiếng Hoa thì đọc bằng giọng Quảng Đông. Mỗi máy ghi mã một kiểu
// (zh-HK, yue-HK, yue...). Không lấy giọng quan thoại thay thế.
const SPEECH = lang === 'zh' ? 'zh-HK' : 'vi-VN';
const MATCH =
  lang === 'zh'
    ? [/^(zh|yue)([-_]Hant)?[-_]HK/i, /^yue([-_]|$)/i, /^zh([-_]Hant)?[-_]MO/i]
    : [/^vi([-_]|$)/i];

function localVoice(): SpeechSynthesisVoice | null | undefined {
  const voices = synth?.getVoices() ?? [];
  if (!voices.length) return undefined;
  for (const pattern of MATCH) {
    const found = voices.find((voice) => pattern.test(voice.lang));
    if (found) return found;
  }
  return null;
}

export function speak(text: string, rate = 0.95): void {
  if (!enabled || !synth) return;
  const voice = localVoice();
  // Không đọc bằng giọng của tiếng khác vì nghe không hiểu được.
  if (voice === null) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH;
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  synth.speak(utterance);
}

// Một số trình duyệt (iPhone) chỉ cho phát tiếng sau lần đọc đầu trong thao tác bấm.
export function unlockVoice(): void {
  if (unlocked || !synth || !enabled) return;
  unlocked = true;
  synth.speak(new SpeechSynthesisUtterance(' '));
}

function renderControls(): void {
  $('voice-btn').textContent = enabled ? t('Tắt giọng đọc') : t('Bật giọng đọc');
  const hint = $('voice-hint');
  if (!synth) hint.textContent = t('Trình duyệt này không hỗ trợ giọng đọc.');
  else if (localVoice() === null) {
    hint.textContent =
      t('Máy này chưa có giọng tiếng Việt nên không đọc số được. Hãy cài giọng đọc tiếng Việt trong phần cài đặt của máy.');
  } else hint.textContent = '';
  hint.hidden = !enabled || !hint.textContent;
}

export function setupVoice(): void {
  synth?.addEventListener('voiceschanged', renderControls);
  $('voice-btn').addEventListener('click', () => {
    enabled = !enabled;
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    if (enabled) unlockVoice();
    else synth?.cancel();
    renderControls();
  });
  renderControls();
}

// Event: đọc số, tên người phải mời và người được uống free.
function announceCaught(view: RoomView): void {
  if (!enabled || !view.event) return;
  synth?.cancel();
  const { lastOut, champion } = view.event;
  const extra = lastOut.length > 3 ? say(' và {a} người nữa', { a: lastOut.length - 3 }) : '';
  const number = view.latest === null ? '' : say('Số {a}. ', { a: spokenNumber(view.latest) });
  const free = champion ? say(' Chúc mừng {a} được uống free!', { a: champion }) : '';
  const names = lastOut.slice(0, 3).join(', ');
  const text = say('{a}{b}{c} phải mời trà sữa đó nha!{d}', { a: number, b: names, c: extra, d: free });
  speak(text);
}

// Đọc số mới, tạm dừng / quay tiếp, tên người kinh, hoặc báo hết số.
export function announceChange(view: RoomView, previous: RoomView | null): void {
  if (view.event && previous?.event && view.event.outWave > previous.event.outWave) {
    announceCaught(view);
  } else if (view.winner) {
    if (!previous?.winner) {
      speak(say('{a} đã kinh! Xin chúc mừng {b}!', { a: view.winner, b: view.winner }));
    }
  } else if (view.status === 'finished') {
    if (previous && previous.status !== 'finished') {
      speak(view.event ? view.notes.map(sayNote).join(' ') : say('Đã quay hết số, không ai kinh.'));
    }
  } else if (view.status === 'playing') {
    if (previous?.status === 'playing' && view.paused !== previous.paused) {
      speak(view.paused ? say('Tạm dừng') : say('Quay tiếp'));
    } else if (view.latest !== null && view.latest !== previous?.latest) {
      const number = say('Số {a}', { a: spokenNumber(view.latest) });
      // Đọc số trước để câu dài có bị ngắt thì vẫn nghe được số. Câu rao là tiếng Việt
      // nên chỉ đọc khi máy đang dùng tiếng Việt.
      const line = lang === 'vi' ? currentLine(view) : '';
      speak(line ? `${number}. ${line}` : number);
    }
  }
}
