// Câu để ĐỌC khi chọn tiếng Hoa: giọng Quảng Đông, viết theo lối nói của người Quảng
// (chữ phồn thể). Chữ trên màn hình vẫn là giản thể, lấy ở zh.ts.
import { fill, Lang, Params, translate } from './translate';

export const YUE: Record<string, string> = {
  // Lô tô và event
  'Số {a}': '{a}號',
  'Số {a}. ': '{a}號。',
  'Tạm dừng': '暫停',
  'Quay tiếp': '繼續開號',
  'Đã quay hết số, không ai kinh.': '啲號碼開晒喇，冇人中。',
  '{a} đã kinh! Xin chúc mừng {b}!': '{a}中咗喇！恭喜{b}！',
  ' và {a} người nữa': '同另外{a}個人',
  ' Chúc mừng {a} được uống free!': '恭喜{a}有得免費飲！',
  '{a}{b}{c} phải mời trà sữa đó nha!{d}': '{a}{b}{c}要請飲奶茶喇！{d}',

  // Bầu cua, xì dách
  'Lắc xong rồi. Chờ mở bát.': '搖好喇，等緊開盅。',
  'Mời bạn kinh bài.': '到你切牌喇。',
  'Tới lượt bạn rồi nha.': '到你喇。',
  '{a} tụ {b}': '{a}第{b}門',
  'Cái': '莊家',

  // Ghép Mười
  '{a} thắng ván này!': '{a}贏咗呢局！',
};

export const spokenText = (lang: Lang, text: string, params?: Params): string =>
  lang === 'zh' ? fill(YUE[text] ?? text, params) : translate(lang, text, params);

// Thông báo của server được đọc lên khi event kết thúc.
const NOTES: [RegExp, (parts: string[]) => string][] = [
  [/^(.+) được uống free!$/, ([name]) => `${name}有得免費飲！`],
  [/^(.+) đã Kinh\. Còn (\d+) người\.$/, ([names, left]) => `${names}中咗喇。仲有${left}個人。`],
  [/^Những người còn lại đủ hàng cùng lúc, ván này không tính\.$/, () => '剩低嘅人同時中，呢局唔計。'],
  [/^Đã quay hết 90 số, không ai kinh\.$/, () => '九十個號碼開晒喇，冇人中。'],
];

export function spokenNote(lang: Lang, note: string): string {
  if (lang !== 'zh') return note;
  for (const [pattern, build] of NOTES) {
    const match = pattern.exec(note);
    if (match) return build(match.slice(1));
  }
  return note;
}
