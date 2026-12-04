// Giọng đọc bằng Web Speech API có sẵn trong trình duyệt, không gọi dịch vụ ngoài.
// Cần thiết bị có giọng tiếng Việt.
import type { RoomView } from '../src/shared/protocol';
import { $ } from './dom';
import { playLaugh, unlockLaugh } from './laugh';
import { lang, spokenNumber, st, t } from './i18n';

const STORAGE_KEY = 'loto-voice';
const synth: SpeechSynthesis | undefined = window.speechSynthesis;
let enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
let unlocked = false;

// undefined: chưa biết danh sách giọng; null: máy không có giọng tiếng Việt.
// Tiếng Hoa là quan thoại (zh-CN), không lấy giọng Quảng Đông hay Đài Loan nếu có CN.
const SPEECH = lang === 'zh' ? 'zh-CN' : 'vi-VN';
const MATCH = lang === 'zh' ? [/^zh[-_]CN/i, /^zh[-_](TW|SG)/i] : [/^vi([-_]|$)/i];

function localVoice(): SpeechSynthesisVoice | null | undefined {
  const voices = synth?.getVoices() ?? [];
  if (!voices.length) return undefined;
  for (const pattern of MATCH) {
    const found = voices.find((voice) => pattern.test(voice.lang));
    if (found) return found;
  }
  return null;
}

export const voiceOn = (): boolean => enabled;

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
  if (enabled) unlockLaugh();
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

// Event: phát tiếng cười rồi đọc số, tên người phải mời và người được uống free.
function announceCaught(view: RoomView): void {
  if (!enabled || !view.event) return;
  synth?.cancel();
  const { lastOut, champion } = view.event;
  const extra = lastOut.length > 3 ? t(' và {a} người nữa', { a: lastOut.length - 3 }) : '';
  const number = view.latest === null ? '' : t('Số {a}. ', { a: spokenNumber(view.latest) });
  const free = champion ? t(' Chúc mừng {a} được uống free!', { a: champion }) : '';
  const text = t('{a}{b}{c} phải mời trà sữa đó nha!{d}', { a: number, b: lastOut.slice(0, 3).join(', '), c: extra, d: free });
  void playLaugh().then(() => speak(text));
}

// Đọc số mới, tạm dừng / quay tiếp, tên người kinh, hoặc báo hết số.
export function announceChange(view: RoomView, previous: RoomView | null): void {
  if (view.event && previous?.event && view.event.outWave > previous.event.outWave) {
    announceCaught(view);
  } else if (view.winner) {
    if (!previous?.winner) {
      speak(t('{a} đã kinh! Xin chúc mừng {b}!', { a: view.winner, b: view.winner }));
    }
  } else if (view.status === 'finished') {
    if (previous && previous.status !== 'finished') {
      speak(view.event ? view.notes.map(st).join(' ') : t('Đã quay hết số, không ai kinh.'));
    }
  } else if (view.status === 'playing') {
    if (previous?.status === 'playing' && view.paused !== previous.paused) {
      speak(view.paused ? t('Tạm dừng') : t('Quay tiếp'));
    } else if (view.latest !== null && view.latest !== previous?.latest) {
      speak(t('Số {a}', { a: spokenNumber(view.latest) }));
    }
  }
}
