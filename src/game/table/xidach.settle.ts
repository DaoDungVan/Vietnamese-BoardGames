// So bài, tính điểm được mất và ghi bảng điểm khi hết ván xì dách.
import type { XdResult } from '../../shared/games';
import { addHistory, addResult, formatDelta } from './score';
import { compareHands, handLabel } from './xidach.logic';
import type { XdHand, XiDachState } from './xidach.round';

export function settle(
  hand: XdHand,
  outcome: XdResult['outcome'],
  times: number,
  label?: string,
): void {
  const sign = outcome === 'win' ? 1 : outcome === 'lose' ? -1 : 0;
  hand.result = {
    outcome,
    delta: sign * hand.bet * times,
    label: label ?? handLabel(hand.cards),
  };
}

export function compareWithDealer(state: XiDachState, id: string): void {
  const hand = state.hands.get(id)!;
  const { outcome, times } = compareHands(hand.cards, state.dealerHand!.cards);
  hand.open = true;
  settle(hand, outcome, times);
}

// Mỗi người một dòng, cộng cả các tụ của họ.
export function recordRound(state: XiDachState): void {
  const players = new Map<string, { name: string; delta: number; labels: string[] }>();
  for (const id of state.order) {
    const hand = state.hands.get(id)!;
    const row = players.get(hand.owner) ?? { name: hand.name, delta: 0, labels: [] };
    row.delta += hand.result!.delta;
    row.labels.push(hand.result!.label);
    players.set(hand.owner, row);
  }

  const dealer = state.dealerHand!;
  let dealerNet = 0;
  const lines: string[] = [];
  for (const [token, { name, delta, labels }] of players) {
    dealerNet -= delta;
    addResult(state.board, token, name, delta);
    lines.push(`${name} (${labels.join(', ')}) ${formatDelta(delta)}`);
  }
  addResult(state.board, state.dealer, dealer.name, dealerNet);
  lines.push(`Cái ${dealer.name} ${formatDelta(dealerNet)}`);
  addHistory(state.board, {
    title: `Ván ${state.round}: cái ${dealer.open ? handLabel(dealer.cards) : 'không xét'}`,
    detail: lines.join(' · '),
  });
}
