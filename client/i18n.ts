// Ngôn ngữ của máy này (mỗi người chọn riêng). Đổi ngôn ngữ thì tải lại trang;
// chỗ ngồi được giữ nên vào lại đúng phòng.
import { numberWords } from '../src/shared/number-words';
import { Lang, Params, translate, translateText } from '../src/shared/i18n/translate';
import { spokenNote, spokenText } from '../src/shared/i18n/yue';

const KEY = 'loto-lang';
const ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'];

function detect(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved === 'vi' || saved === 'zh') return saved;
  return /^zh/i.test(navigator.language) ? 'zh' : 'vi';
}

export const lang: Lang = detect();

// Câu của trình duyệt.
export const t = (text: string, params?: Params): string => translate(lang, text, params);
// Câu server gửi sang.
export const st = (text: string): string =>
  text === 'Internal server error'
    ? t('Máy chủ đang trục trặc, bạn thử lại sau ít phút nhé.')
    : translateText(lang, text);
export const spokenNumber = (n: number): string =>
  lang === 'zh' ? String(n) : numberWords(n);
// Câu để đọc thành tiếng. Chọn tiếng Hoa thì chữ giản thể nhưng đọc tiếng Quảng.
export const say = (text: string, params?: Params): string => spokenText(lang, text, params);
export const sayNote = (note: string): string => spokenNote(lang, note);

// Dịch phần chữ có sẵn trong trang, chạy một lần trước khi có dữ liệu người chơi.
function translatePage(): void {
  const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = clean(node.textContent ?? '');
    const next = st(text);
    if (next !== text) node.textContent = next;
  }
  for (const element of Array.from(document.body.querySelectorAll('*'))) {
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (value) element.setAttribute(name, st(clean(value)));
    }
  }
  document.title = st(document.title);
}

export function setupLanguage(): void {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'vi';
  if (lang === 'zh') translatePage();
  const button = document.getElementById('lang-btn');
  if (!button) return;
  // Nút ghi tên ngôn ngữ còn lại, bằng chính chữ của ngôn ngữ đó.
  button.textContent = lang === 'zh' ? 'Tiếng Việt' : '中文';
  button.addEventListener('click', () => {
    localStorage.setItem(KEY, lang === 'zh' ? 'vi' : 'zh');
    location.reload();
  });
}
