// Gác cho đủ bản dịch: thêm câu mới ở giao diện, trang hay server mà quên dịch
// thì test này đỏ.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import * as ts from 'typescript';
import { FACE_NAMES, GAME_NAMES } from '../games';
import { translate, translateText } from './translate';
import { ZH } from './zh';

const root = join(__dirname, '..', '..', '..');
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

const files = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return files(path);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') ? [path] : [];
  });

const read = (path: string): string => readFileSync(join(root, path), 'utf8');

// Giá trị thử cho chỗ trống trong câu server ghép.
function sample(expression: string): string {
  if (expression.includes('dealer.open')) return '20 điểm';
  if (expression.startsWith('formatDelta')) return '+7';
  if (expression.startsWith('labels')) return 'Quắc 23';
  if (expression.includes('FACE_NAMES')) return 'Cua, Nai';
  if (expression.includes('active.tu')) return '2';
  return '7';
}

function serverSentences(): string[] {
  const found: string[] = [];
  for (const path of [...files('src/game'), ...files('src/account'), ...files('src/calls'), ...files('src/pages')]) {
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      let text: string | null = null;
      if (ts.isStringLiteralLike(node)) text = node.text;
      else if (ts.isTemplateExpression(node)) {
        text = node.templateSpans.reduce(
          (out, span) => out + sample(span.expression.getText()) + span.literal.text,
          node.head.text,
        );
      }
      if (text !== null && VIETNAMESE.test(text)) found.push(text);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

describe('bản dịch tiếng Hoa', () => {
  it('mọi câu t(...) của trình duyệt đều có trong từ điển', () => {
    const missing = files('client')
      .flatMap((path) =>
        Array.from(read(path).matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g), (m) => m[1]),
      )
      .filter((key) => ZH[key] === undefined);
    expect(missing).toEqual([]);
  });

  it('mọi chữ có sẵn trong trang đều dịch được', () => {
    const views = ['views/index.ejs', 'views/cau-rao.ejs', 'views/partials/chagee.ejs', 'views/partials/table.ejs'];
    const missing = views.flatMap((path) => {
      const html = read(path)
        .replace(/<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, '')
        // Chỗ chèn của EJS: tên trò trong lời mời được khớp bằng mẫu.
        .replace(/<%[\s\S]*?%>/g, '');
      const texts = [
        ...Array.from(html.matchAll(/>([^<>]+)</g), (m) => m[1]),
        ...Array.from(html.matchAll(/(?:placeholder|aria-label|title|alt)="([^"]*)"/g), (m) => m[1]),
      ];
      return texts
        .map((text) => text.replace(/\s+/g, ' ').trim())
        .filter((text) => VIETNAMESE.test(text) && VIETNAMESE.test(translateText('zh', text)));
    });
    expect(missing).toEqual([]);
  });

  it('mọi câu server gửi đều dịch được', () => {
    // Lịch sử ván được dịch theo từng đoạn.
    const missing = serverSentences().filter((sentence) =>
      VIETNAMESE.test(
        sentence.split(' · ').map((part) => translateText('zh', part)).join(''),
      ),
    );
    expect(missing).toEqual([]);
  });

  it('tên trò và sáu cửa có bản dịch', () => {
    const names = [...Object.values(GAME_NAMES), ...Object.values(FACE_NAMES)];
    expect(names.filter((name) => ZH[name] === undefined)).toEqual([]);
  });

  it('câu ghép giữ nguyên tên người và dịch phần còn lại', () => {
    expect(translateText('zh', 'Số 54')).toBe('54 号');
    expect(translateText('zh', 'Văn tụ 2')).toBe('Văn 第2门');
    expect(translateText('zh', 'Cô Ba (20 điểm, Quắc 23) −10')).toBe('Cô Ba（20 点、爆牌 23）−10');
    expect(translateText('zh', 'Ván 3: Cua, Cua, Nai')).toBe('第 3 局：螃蟹、螃蟹、鹿');
    expect(translateText('zh', 'Bạn được mời vào phòng Bầu Cua')).toBe('你受邀加入房间 鱼虾蟹');
    expect(translate('zh', 'Còn {a} người chưa Kinh', { a: 4 })).toBe('还有 4 人没中');
  });

  it('tiếng Việt giữ nguyên câu gốc', () => {
    expect(translate('vi', 'Còn {a} người chưa Kinh', { a: 4 })).toBe('Còn 4 người chưa Kinh');
    expect(translateText('vi', 'Số 54')).toBe('Số 54');
  });
});
