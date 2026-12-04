// Dịch giao diện. Tiếng Việt là câu gốc, đồng thời là khóa tra từ điển.
import { ZH } from './zh';
import { ZH_PATTERNS } from './zh-patterns';

export type Lang = 'vi' | 'zh';
export type Params = Record<string, string | number>;

export const fill = (template: string, params: Params = {}): string =>
  template.replace(/\{(\w+)\}/g, (hole, key: string) =>
    key in params ? String(params[key]) : hole,
  );

// Câu do trình duyệt tự ghép: tra đúng câu gốc rồi điền chỗ trống.
export function translate(lang: Lang, text: string, params?: Params): string {
  return fill(lang === 'zh' ? (ZH[text] ?? text) : text, params);
}

// Câu đã ghép sẵn (từ server hoặc trang HTML): tra nguyên câu, không có thì
// khớp mẫu. Không nhận ra thì giữ nguyên.
export function translateText(lang: Lang, text: string): string {
  if (lang !== 'zh' || !text) return text;
  if (ZH[text] !== undefined) return ZH[text];
  for (const [pattern, build] of ZH_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return build(match.slice(1), (part) => translateText(lang, part));
  }
  return text;
}
