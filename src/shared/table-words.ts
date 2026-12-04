// Câu đọc cho Bầu Cua và Xì Dách. Từ một âm tiết đọc trơ trọi nghe rất khó, nên
// ghép thành câu có chữ dẫn và dấu chấm để giọng máy ngắt nghỉ, như "Số năm mươi" ở lô tô.
import { Face, FACE_NAMES } from './games';
import { numberWords } from './number-words';

const spokenFace = (face: Face): string =>
  face === 'bau' ? 'trái bầu' : `con ${FACE_NAMES[face].toLowerCase()}`;

// Gộp các con giống nhau: "Mở bát. Hai con cua. Một con nai."
export function diceSentence(dice: readonly Face[]): string {
  const counts = new Map<Face, number>();
  for (const face of dice) counts.set(face, (counts.get(face) ?? 0) + 1);
  const parts = Array.from(counts, ([face, n]) => {
    const text = `${numberWords(n)} ${spokenFace(face)}`;
    return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
  });
  return `Mở bát. ${parts.join(' ')}`;
}

// label là tên bài trên màn hình: "Xì dách", "Ngũ linh 19", "Quắc 24"...
export function handSentence(who: string, label: string): string {
  const kind = label.replace(/ \d+$/, '').toLowerCase();
  return kind === 'quắc' ? `${who} bị quắc rồi.` : `${who} được ${kind}.`;
}
