// Câu server ghép sẵn có chỗ trống. Tên người chơi giữ nguyên; phần còn lại dịch
// tiếp qua hàm `tr`. Mẫu cụ thể đứng trước mẫu chung.
type Build = (parts: string[], tr: (text: string) => string) => string;

const list = (text: string, tr: (part: string) => string, joiner = '、'): string =>
  text.split(', ').map(tr).join(joiner);

const DELTA = '([+−]\\d+|0)';

export const ZH_PATTERNS: [RegExp, Build][] = [
  // Lô tô và event
  [/^Số (\d+)$/, ([n]) => `${n} 号`],
  [/^(.+) KINH! Tờ (\d+), hàng (\d+): (.+)$/, ([name, sheet, row, numbers]) =>
    `${name} 中了！第 ${sheet} 张第 ${row} 行：${numbers}`],
  [/^Số (\d+) nằm trên tờ đã khóa$/, ([n]) => `${n} 号在锁定的那张纸上`],
  [/^(.+) được uống free!$/, ([name]) => `${name} 免费喝奶茶！`],
  [/^(.+) đã Kinh\. Còn (\d+) người\.$/, ([names, left]) => `${names} 中了。还剩 ${left} 人。`],

  // Trang mời
  [/^Bạn được mời vào phòng ?(.*)$/, ([game], tr) => `你受邀加入房间 ${tr(game)}`.trim()],

  // Bầu cua và xì dách
  [/^Đặt tối đa (\d+) điểm$/, ([n]) => `最多下注 ${n} 分`],
  [/^Bàn đã đủ (\d+) người$/, ([n]) => `本桌已满 ${n} 人`],
  [/^Chưa đủ (\d+) điểm, phải rút thêm$/, ([n]) => `不到 ${n} 点，必须继续要牌`],
  [/^Cái phải đủ (\d+) điểm mới được xét$/, ([n]) => `庄家满 ${n} 点才能开牌`],
  [/^Ngũ linh (\d+)$/, ([n]) => `五小龙 ${n}`],
  [/^Quắc (\d+)$/, ([n]) => `爆牌 ${n}`],
  [/^(\d+) điểm$/, ([n]) => `${n} 点`],

  // Lịch sử ván
  [/^Ván (\d+): cái (.+)$/, ([round, hand], tr) => `第 ${round} 局：庄家 ${tr(hand)}`],
  [/^Ván (\d+): (.+) thắng$/, ([round, name]) => `第 ${round} 局：${name} 赢`],
  [/^Ván (\d+): (.+)$/, ([round, faces], tr) => `第 ${round} 局：${list(faces, tr)}`],
  [new RegExp(`^Cái (.+) ${DELTA}$`), ([name, delta]) => `庄家 ${name} ${delta}`],
  [new RegExp(`^(.+?) \\((.+)\\) ${DELTA}$`), ([name, labels, delta], tr) =>
    `${name}（${list(labels, tr)}）${delta}`],

  [/^(.+) tụ ([12])$/, ([name, hand]) => `${name} 第${hand}门`],
];
