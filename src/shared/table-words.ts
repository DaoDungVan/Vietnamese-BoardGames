// Câu đọc cho Bầu Cua và Xì Dách. Từ một âm tiết đọc trơ trọi nghe rất khó, nên
// ghép thành câu có chữ dẫn và dấu chấm để giọng máy ngắt nghỉ, như "Số năm mươi" ở lô tô.
import { Face, FACE_NAMES } from './games';
import type { Lang } from './i18n/translate';
import { numberWords } from './number-words';

const spokenFace = (face: Face): string =>
  face === 'bau' ? 'trái bầu' : `con ${FACE_NAMES[face].toLowerCase()}`;
// Tiếng Hoa đọc bằng giọng Quảng Đông nên viết theo lối nói Quảng (phồn thể).
// Số lượng: 兩 chứ không đọc 二 trước lượng từ.
const YUE_COUNT = ['', '一', '兩', '三'];
// Lượng từ kèm tên từng con: 一條魚, 一隻雞.
const YUE_FACE: Record<Face, string> = {
  bau: '個葫蘆',
  cua: '隻蟹',
  tom: '隻蝦',
  ca: '條魚',
  ga: '隻雞',
  nai: '隻鹿',
};
const YUE_HAND: Record<string, string> = {
  'Xì bàng': '雙A',
  'Xì dách': '黑傑克',
  'Ngũ linh': '五小龍',
};

// Gộp các con giống nhau: "Mở bát. Hai con cua. Một con nai."
export function diceSentence(dice: readonly Face[], lang: Lang = 'vi'): string {
  const counts = new Map<Face, number>();
  for (const face of dice) counts.set(face, (counts.get(face) ?? 0) + 1);
  const parts = Array.from(counts, ([face, n]) => {
    if (lang === 'zh') return `${YUE_COUNT[n]}${YUE_FACE[face]}。`;
    const text = `${numberWords(n)} ${spokenFace(face)}`;
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  });
  return lang === 'zh' ? `開盅喇。${parts.join('')}` : `Mở bát. ${parts.join(' ')}`;
}

// label là tên bài trên màn hình: "Xì dách", "Ngũ linh 19", "Quắc 24"...
export function handSentence(who: string, label: string, lang: Lang = 'vi'): string {
  const kind = label.replace(/ \d+$/, '');
  const busted = kind === 'Quắc';
  if (lang === 'zh') {
    return busted ? `${who}爆咗喇。` : `${who}攞到${YUE_HAND[kind] ?? kind}。`;
  }
  return busted ? `${who} bị quắc rồi.` : `${who} được ${kind.toLowerCase()}.`;
}
