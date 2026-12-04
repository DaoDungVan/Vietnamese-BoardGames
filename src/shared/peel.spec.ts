import { peelPoint, peelProgress, peelShape, Point } from './peel';

const area = (p: Point[]): number =>
  Math.abs(
    p.reduce((sum, [x, y], i) => {
      const [nx, ny] = p[(i + 1) % p.length];
      return sum + x * ny - nx * y;
    }, 0),
  ) / 2;

describe('nặn bài từ góc dưới trái', () => {
  it('chưa kéo thì lưng còn nguyên, không có mép lật', () => {
    const shape = peelShape(100, 140, [0, 140]);
    expect(area(shape.cover)).toBe(14000);
    expect(shape.flap).toEqual([]);
  });

  it('kéo một ít thì chỉ góc dưới trái hở ra, mép lật bằng đúng phần hở', () => {
    const { cover, flap } = peelShape(100, 140, [40, 100]);
    // Tam giác vuông cạnh 40 ở góc.
    expect(area(flap)).toBeCloseTo(800);
    expect(area(cover) + area(flap)).toBeCloseTo(14000);
    expect(cover).not.toContainEqual([0, 140]);
    expect(cover).toContainEqual([100, 0]);
  });

  it('kéo thật xa thì lưng mất hết', () => {
    expect(area(peelShape(100, 140, [220, -168]).cover)).toBe(0);
  });

  it('kéo lên phải thì theo tay, kéo hướng khác vẫn gấp theo đường chéo', () => {
    const [ux, uy] = peelPoint(100, 140, 50, -50);
    expect(ux).toBeCloseTo(70);
    expect(uy).toBeCloseTo(70);
    const down = peelPoint(100, 140, 0, 80);
    expect(down[0]).toBeGreaterThan(0);
    expect(down[1]).toBeLessThan(140);
    expect(peelProgress(100, 140, [100, 0])).toBeCloseTo(1);
  });
});
