// Diễn biến một ván xì dách: đặt điểm -> xào -> kinh bài -> rút lần lượt -> cái xét.
// Chia 2 lá đầu từ trên xấp; rút thêm thì kéo lá dưới cùng.
import type { Card, XdPhase, XdResult } from '../../shared/games';
import { addDrop, addHistory, addResult, Board, createBoard, formatDelta } from './score';
import {
  canTakeMore,
  compareHands,
  cutDeck,
  DEALER_MIN,
  handKind,
  handLabel,
  isBlackjack,
  oldEnough,
  PLAYER_MIN,
} from './xidach.logic';

export interface XdHand {
  name: string;
  cards: Card[];
  stood: boolean;
  // Đã lật cho cả bàn xem.
  open: boolean;
  result: XdResult | null;
}

export interface XiDachState {
  phase: XdPhase;
  round: number;
  // Điểm đặt, khóa là token.
  bets: Map<string, number>;
  deck: Card[];
  // Người chơi của ván này theo thứ tự rút, không gồm cái.
  order: string[];
  hands: Map<string, XdHand>;
  dealer: string;
  dealerHand: XdHand | null;
  turn: string | null;
  cutter: string | null;
  lastCutter: string | null;
  board: Board;
}

export const createXiDach = (): XiDachState => ({
  phase: 'betting',
  round: 1,
  bets: new Map(),
  deck: [],
  order: [],
  hands: new Map(),
  dealer: '',
  dealerHand: null,
  turn: null,
  cutter: null,
  lastCutter: null,
  board: createBoard(),
});

export const xdActive = (state: XiDachState): boolean =>
  state.phase === 'cutting' || state.phase === 'playing' || state.phase === 'dealer';

// Ván mới: đặt điểm lại từ đầu, không ai bị đặt hộ khi đang vắng.
export function newXiDachRound(state: XiDachState): void {
  if (state.phase === 'done') state.round++;
  state.phase = 'betting';
  state.bets.clear();
  state.deck = [];
  state.order = [];
  state.hands.clear();
  state.dealer = '';
  state.dealerHand = null;
  state.turn = null;
  state.cutter = null;
}

const emptyHand = (name: string): XdHand => ({
  name,
  cards: [],
  stood: false,
  open: false,
  result: null,
});

// players: những người đặt điểm theo thứ tự ngồi, kèm tên.
export function prepareDeal(
  state: XiDachState,
  deck: Card[],
  players: { token: string; name: string }[],
  dealer: { token: string; name: string },
): void {
  state.deck = deck;
  state.order = players.map((p) => p.token);
  state.hands = new Map(players.map((p) => [p.token, emptyHand(p.name)]));
  state.dealer = dealer.token;
  state.dealerHand = emptyHand(dealer.name);
  // Người kinh xoay vòng theo thứ tự ngồi.
  const last = state.lastCutter ? state.order.indexOf(state.lastCutter) : -1;
  state.cutter = state.order[(last + 1) % state.order.length];
  state.turn = null;
  state.phase = 'cutting';
}

function settle(
  state: XiDachState,
  token: string,
  outcome: XdResult['outcome'],
  times: number,
  label?: string,
): void {
  const hand = state.hands.get(token)!;
  const bet = state.bets.get(token) ?? 0;
  const sign = outcome === 'win' ? 1 : outcome === 'lose' ? -1 : 0;
  hand.result = {
    outcome,
    delta: sign * bet * times,
    label: label ?? handLabel(hand.cards),
  };
}

function compareWithDealer(state: XiDachState, token: string): void {
  const hand = state.hands.get(token)!;
  const { outcome, times } = compareHands(hand.cards, state.dealerHand!.cards);
  hand.open = true;
  settle(state, token, outcome, times);
}

const unsettled = (state: XiDachState): string[] =>
  state.order.filter((token) => !state.hands.get(token)!.result);

export function cutAndDeal(state: XiDachState, percent: number): void {
  state.deck = cutDeck(state.deck, percent);
  state.lastCutter = state.cutter;
  state.cutter = null;
  const seats = [...state.order.map((t) => state.hands.get(t)!), state.dealerHand!];
  for (let i = 0; i < 2; i++) {
    for (const hand of seats) hand.cards.push(state.deck.shift()!);
  }
  state.phase = 'playing';
  openingCheck(state);
}

// Xì bàng, xì dách lật ngay. Cái có thì xét hết, ván kết thúc.
function openingCheck(state: XiDachState): void {
  const dealer = state.dealerHand!;
  if (isBlackjack(dealer.cards)) {
    dealer.open = true;
    for (const token of state.order) compareWithDealer(state, token);
    finish(state);
    return;
  }
  for (const token of state.order) {
    const hand = state.hands.get(token)!;
    if (!isBlackjack(hand.cards)) continue;
    hand.open = true;
    settle(state, token, 'win', 2);
  }
  advance(state);
}

// Chuyển lượt cho người kế tiếp chưa dằn; hết người thì tới cái.
export function advance(state: XiDachState): void {
  if (!xdActive(state)) return;
  if (!unsettled(state).length) {
    finish(state);
    return;
  }
  if (state.phase !== 'playing') return;
  const next = state.order.find((token) => {
    const hand = state.hands.get(token)!;
    return !hand.result && !hand.stood;
  });
  if (next) {
    state.turn = next;
    return;
  }
  state.phase = 'dealer';
  state.turn = state.dealer;
}

const handOnTurn = (state: XiDachState, token: string): XdHand => {
  if (state.turn !== token) throw new Error('Chưa tới lượt bạn');
  return token === state.dealer ? state.dealerHand! : state.hands.get(token)!;
};

// Kéo lá dưới cùng của xấp bài.
export function draw(state: XiDachState, token: string): void {
  const hand = handOnTurn(state, token);
  if (!canTakeMore(hand.cards)) throw new Error('Không rút thêm được nữa');
  hand.cards.push(state.deck.pop()!);
}

export function stand(state: XiDachState, token: string): void {
  const hand = handOnTurn(state, token);
  if (token === state.dealer) throw new Error('Cái bấm Xét để so bài');
  if (!oldEnough(hand.cards, PLAYER_MIN)) {
    throw new Error(`Chưa đủ ${PLAYER_MIN} điểm, phải rút thêm`);
  }
  hand.stood = true;
  advance(state);
}

export const dealerCanCheck = (state: XiDachState): boolean =>
  state.phase === 'dealer' && oldEnough(state.dealerHand!.cards, DEALER_MIN);

// Xét từng tụ hoặc xét hết. Đã xét là chốt, cái rút tiếp không đổi kết quả.
export function check(state: XiDachState, tokens: readonly string[] | 'all'): void {
  if (!dealerCanCheck(state)) {
    throw new Error(`Cái phải đủ ${DEALER_MIN} điểm mới được xét`);
  }
  const waiting = unsettled(state);
  const chosen = tokens === 'all' ? waiting : waiting.filter((t) => tokens.includes(t));
  if (!chosen.length) throw new Error('Tụ này đã xét rồi');
  state.dealerHand!.open = true;
  for (const token of chosen) compareWithDealer(state, token);
  advance(state);
}

// Người đang tới lượt ngồi im: chưa đủ tuổi thì thua, đủ rồi thì coi như dằn.
export function skip(state: XiDachState): void {
  if (state.phase !== 'playing' || !state.turn) throw new Error('Không có ai để bỏ lượt');
  const hand = state.hands.get(state.turn)!;
  if (oldEnough(hand.cards, PLAYER_MIN)) hand.stood = true;
  else settle(state, state.turn, 'lose', 1, 'Bỏ lượt khi chưa đủ tuổi');
  advance(state);
}

// Rớt mạng quá lâu: huề, nhưng đã quắc thì vẫn thua.
export function drop(state: XiDachState, token: string): void {
  const hand = state.hands.get(token);
  if (!hand || !xdActive(state)) return;
  addDrop(state.board, token, hand.name);
  // Chưa chia bài thì rút khỏi ván, không tính gì.
  if (state.phase === 'cutting') {
    state.order = state.order.filter((t) => t !== token);
    state.hands.delete(token);
    state.bets.delete(token);
    if (!state.order.length) cancelDeal(state);
    else if (state.cutter === token) state.cutter = state.order[0];
    return;
  }
  if (hand.result) return;
  if (handKind(hand.cards) === 'quac') settle(state, token, 'lose', 1);
  else settle(state, token, 'push', 1, 'Rớt mạng');
  advance(state);
}

// Cái rớt mạng quá lâu: hủy ván. Tụ đã xét thì giữ nguyên kết quả.
export function abort(state: XiDachState): void {
  if (!xdActive(state)) return;
  if (state.phase === 'cutting') {
    cancelDeal(state);
    return;
  }
  for (const token of unsettled(state)) settle(state, token, 'push', 1, 'Hủy ván');
  finish(state);
}

// Chưa chia bài: quay lại đặt điểm, giữ nguyên mức đã đặt.
function cancelDeal(state: XiDachState): void {
  state.phase = 'betting';
  state.deck = [];
  state.order = [];
  state.hands.clear();
  state.dealer = '';
  state.dealerHand = null;
  state.cutter = null;
  state.turn = null;
}

function finish(state: XiDachState): void {
  state.phase = 'done';
  state.turn = null;
  const dealer = state.dealerHand!;
  let dealerNet = 0;
  const lines: string[] = [];
  for (const token of state.order) {
    const hand = state.hands.get(token)!;
    const { delta, label } = hand.result!;
    dealerNet -= delta;
    addResult(state.board, token, hand.name, delta);
    lines.push(`${hand.name} (${label}) ${formatDelta(delta)}`);
  }
  addResult(state.board, state.dealer, dealer.name, dealerNet);
  lines.push(`Cái ${dealer.name} ${formatDelta(dealerNet)}`);
  addHistory(state.board, {
    title: `Ván ${state.round}: cái ${dealer.open ? handLabel(dealer.cards) : 'không xét'}`,
    detail: lines.join(' · '),
  });
}
