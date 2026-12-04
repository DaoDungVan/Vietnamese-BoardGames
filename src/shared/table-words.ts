// Câu đọc cho Bầu Cua và Xì Dách. Từ một âm tiết đọc trơ trọi nghe rất khó, nên
// ghép thành câu có chữ dẫn và dấu chấm để giọng máy ngắt nghỉ, như "Số năm mươi" ở lô tô.
import { Face, FACE_NAMES } from './games';
import { Lang, translate, translateText } from './i18n/translate';
import { numberWords } from './number-words';

const spokenFace = (face: Face): string =>
  face === 'bau' ? 'trái bầu' : `con ${FACE_NAMES[face].toLowerCase()}`;
// Số lượng trong tiếng Hoa: 两 chứ không đọc 二 trước lượng từ.
const ZH_COUNT = ['', '一', '两', '三'];
// Lượng từ của từng con: 一条鱼, 一只鸡.
const ZH_MEASURE: Record<Face, string> = {
  bau: '个',
  cua: '只',
  tom: '只',
  ca: '条',
  ga: '只',
  nai: '只',
};

// Gộp các con giống nhau: "Mở bát. Hai con cua. Một con nai."
export function diceSentence(dice: readonly Face[], lang: Lang = 'vi'): string {
  const counts = new Map<Face, number>();
  for (const face of dice) counts.set(face, (counts.get(face) ?? 0) + 1);
  const parts = Array.from(counts, ([face, n]) => {
    if (lang === 'zh') return `${ZH_COUNT[n]}${ZH_MEASURE[face]}${translate(lang, FACE_NAMES[face])}。`;
    const text = `${numberWords(n)} ${spokenFace(face)}`;
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  });
  return lang === 'zh' ? `开盅。${parts.join('')}` : `Mở bát. ${parts.join(' ')}`;
}

// label là tên bài trên màn hình: "Xì dách", "Ngũ linh 19", "Quắc 24"...
export function handSentence(who: string, label: string, lang: Lang = 'vi'): string {
  const kind = label.replace(/ \d+$/, '');
  const busted = kind === 'Quắc';
  if (lang === 'zh') {
    return busted ? `${who}爆牌了。` : `${who}拿到${translateText(lang, kind)}。`;
  }
  return busted ? `${who} bị quắc rồi.` : `${who} được ${kind.toLowerCase()}.`;
}
