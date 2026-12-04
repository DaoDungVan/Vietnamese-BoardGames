// Luật bầu cua thuần: lắc 3 xúc xắc và tính được thua.
import { Bets, Face, FACES } from '../../shared/games';
import type { Rng } from '../loto.logic';

export const rollDice = (rng: Rng): Face[] =>
  [0, 1, 2].map(() => FACES[Math.floor(rng() * FACES.length)]);

// Mỗi cửa: ra n con thì thắng n lần mức đặt, không ra thì thua mức đó.
export function netOf(bets: Bets, dice: readonly Face[]): number {
  return Object.entries(bets).reduce((sum, [face, amount]) => {
    const hits = dice.filter((d) => d === face).length;
    return sum + amount! * (hits || -1);
  }, 0);
}
