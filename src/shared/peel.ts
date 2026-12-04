// Hình học của kiểu nặn bài: gấp lá bài từ góc dưới bên trái.
// Tọa độ tính trong lá bài, gốc ở góc trên trái.
export type Point = [number, number];

// Kéo xa hơn ngón tay một chút để không phải quẹt hết màn hình.
const REACH = 1.4;
// Điểm kéo cách góc quá bằng này lần đường chéo thì coi như nặn xong.
export const PEEL_DONE = 1.15;

// Giữ phần đa giác có side >= 0 (cắt Sutherland-Hodgman).
function clip(polygon: Point[], side: (p: Point) => number): Point[] {
  const out: Point[] = [];
  polygon.forEach((from, i) => {
    const to = polygon[(i + 1) % polygon.length];
    const a = side(from);
    const b = side(to);
    if (a >= 0) out.push(from);
    if (a >= 0 === b >= 0) return;
    const t = a / (a - b);
    out.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
  });
  return out;
}

// Góc dưới trái bị kéo tới điểm `to`: nếp gấp là đường trung trực của đoạn đó.
// cover là phần lưng còn nằm lại, flap là mép giấy lật lên.
export function peelShape(
  width: number,
  height: number,
  to: Point,
): { cover: Point[]; flap: Point[] } {
  const rect: Point[] = [[0, 0], [width, 0], [width, height], [0, height]];
  const dx = to[0];
  const dy = to[1] - height;
  const length = Math.hypot(dx, dy);
  if (length < 1) return { cover: rect, flap: [] };
  const nx = dx / length;
  const ny = dy / length;
  const side = (p: Point): number =>
    (p[0] - dx / 2) * nx + (p[1] - height - dy / 2) * ny;
  const flap = clip(rect, (p) => -side(p)).map((p): Point => {
    const d = side(p);
    return [p[0] - 2 * d * nx, p[1] - 2 * d * ny];
  });
  return { cover: clip(rect, side), flap };
}

// Điểm kéo suy ra từ quãng ngón tay đã đi. Kéo lên sang phải thì theo đúng tay,
// kéo hướng khác thì gấp theo đường chéo.
export function peelPoint(width: number, height: number, dx: number, dy: number): Point {
  if (dx > 0 && dy < 0) return [dx * REACH, height + dy * REACH];
  const far = (Math.hypot(dx, dy) * REACH) / Math.hypot(width, height);
  return [width * far, height - height * far];
}

export const peelProgress = (width: number, height: number, to: Point): number =>
  Math.hypot(to[0], to[1] - height) / Math.hypot(width, height);
