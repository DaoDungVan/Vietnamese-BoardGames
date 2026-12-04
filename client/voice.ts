// Giọng đọc bằng Web Speech API có sẵn trong trình duyệt, không gọi dịch vụ ngoài.
// Cần thiết bị có giọng tiếng Việt.
import { numberWords } from '../src/shared/number-words';
import type { RoomView } from '../src/shared/protocol';
import { $ } from './dom';
import { playLaugh, unlockLaugh } from './laugh';

const STORAGE_KEY = 'loto-voice';
const synth: SpeechSynthesis | undefined = window.speechSynthesis;
let enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
let unlocked = false;

// undefined: chưa biết danh sách giọng; null: máy không có giọng tiếng Việt.
function vietnameseVoice(): SpeechSynthesisVoice | null | undefined {
  const voices = synth?.getVoices() ?? [];
  if (!voices.length) return undefined;
  return voices.find((voice) => /^vi([-_]|$)/i.test(voice.lang)) ?? null;
}

export const voiceOn = (): boolean => enabled;

export function speak(text: string, rate = 0.95): void {
  if (!enabled || !synth) return;
  const voice = vietnameseVoice();
  // Không đọc tiếng Việt bằng giọng nước ngoài vì nghe không hiểu được.
  if (voice === null) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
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
  $('voice-btn').textContent = enabled ? 'Tắt giọng đọc' : 'Bật giọng đọc';
  const hint = $('voice-hint');
  if (!synth) hint.textContent = 'Trình duyệt này không hỗ trợ giọng đọc.';
  else if (vietnameseVoice() === null) {
    hint.textContent =
      'Máy này chưa có giọng tiếng Việt nên không đọc số được. Hãy cài giọng đọc tiếng Việt trong phần cài đặt của máy.';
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
  const extra = lastOut.length > 3 ? ` và ${lastOut.length - 3} người nữa` : '';
  const number = view.latest === null ? '' : `Số ${numberWords(view.latest)}. `;
  const free = champion ? ` Chúc mừng ${champion} được uống free!` : '';
  const text = `${number}${lastOut.slice(0, 3).join(', ')}${extra} phải mời trà sữa đó nha!${free}`;
  void playLaugh().then(() => speak(text));
}

// Đọc số mới, tạm dừng / quay tiếp, tên người kinh, hoặc báo hết số.
export function announceChange(view: RoomView, previous: RoomView | null): void {
  if (view.event && previous?.event && view.event.outWave > previous.event.outWave) {
    announceCaught(view);
  } else if (view.winner) {
    if (!previous?.winner) {
      speak(`${view.winner} đã kinh! Xin chúc mừng ${view.winner}!`);
    }
  } else if (view.status === 'finished') {
    if (previous && previous.status !== 'finished') {
      speak(view.event ? view.notes.join(' ') : 'Đã quay hết số, không ai kinh.');
    }
  } else if (view.status === 'playing') {
    if (previous?.status === 'playing' && view.paused !== previous.paused) {
      speak(view.paused ? 'Tạm dừng' : 'Quay tiếp');
    } else if (view.latest !== null && view.latest !== previous?.latest) {
      speak(`Số ${numberWords(view.latest)}`);
    }
  }
}
