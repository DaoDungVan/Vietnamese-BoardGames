import { Test } from '@nestjs/testing';
import { GameModule } from './game.module';
import { RNG } from './room.service';
import { secureRandom } from './secure-random';

describe('nguồn ngẫu nhiên mật mã', () => {
  it('trả về số trong [0, 1), trải đều và không lặp', () => {
    const values = Array.from({ length: 20000 }, () => secureRandom());
    values.forEach((v) => {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    });
    expect(new Set(values).size).toBe(values.length);
    const mean = values.reduce((a, b) => a + b) / values.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('game thật dùng nguồn này, không dùng Math.random', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [GameModule],
    }).compile();
    expect(moduleRef.get(RNG)).toBe(secureRandom);
    await moduleRef.close();
  });
});
