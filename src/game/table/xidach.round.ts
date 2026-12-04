// Diễn biến một ván xì dách: đặt điểm -> xào -> kinh bài -> rút lần lượt -> cái xét.
// Chia 2 lá đầu từ trên xấp; rút thêm thì kéo lá dưới cùng.
import type { Card, XdPhase, XdResult } from '../../shared/games';
import { addDrop, Board, createBoard } from './score';
import {
  canTakeMore,
  cutDeck,
  DEALER_MIN,
  handKind,
  isBlackjack,
  oldEnough,
  PLAYER_MIN,
} from './xidach.logic';
import { compareWithDealer, recordRound, settle } from './xidach.settle';

// Mã lượt của cái; tụ của người chơi là "<mã người>:<số tụ>".
export const DEALER_TURN = 'cai';

export interface XdHand {
  // Token của chủ tụ.
  owner: string;
  name: string;
  bet: number;
  // 1 hoặc 2 khi người đó chơi hai tụ, 0 khi chỉ một.
  tu: number;
  cards: Card[];
  stood: boolean;
  // Đã lật cho cả bàn xem.
  open: boolean;
  result: XdResult | null;
}

export interface XiDachState {
  phase: XdPhase;
  round: number;
  // Điểm đặt của từng tụ (tối đa 2), khóa là token.
  bets: Map<string, number[]>;
  deck: Card[];
  // Các tụ của ván này theo thứ tự rút, không gồm cái.
  order: string[];
  // Khóa là mã tụ.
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

const emptyHand = (owner: string, name: string, bet = 0, tu = 0): XdHand => ({
  owner,
  name,
  bet,
  tu,
  cards: [],
  stood: false,
  open: false,
  result: null,
});

export interface Entrant {
  token: string;
  id: string;
  name: string;
}

// players: người đặt điểm theo thứ tự ngồi; số tụ lấy theo số mức đã đặt.
export function prepareDeal(
  state: XiDachState,
  deck: Card[],
  players: Entrant[],
  dealer: Entrant,
): void {
  state.deck = deck;
  state.order = [];
  state.hands = new Map();
  for (const player of players) {
    const bets = state.bets.get(player.token)!;
    bets.forEach((bet, i) => {
      const id = `${player.id}:${i}`;
      state.order.push(id);
      const tu = bets.length > 1 ? i + 1 : 0;
      state.hands.set(id, emptyHand(player.token, player.name, bet, tu));
    });
  }
  state.dealer = dealer.token;
  state.dealerHand = emptyHand(dealer.token, dealer.name);
  // Người kinh xoay vòng theo thứ tự ngồi.
  const owners = players.map((p) => p.token);
  const last = state.lastCutter ? owners.indexOf(state.lastCutter) : -1;
  state.cutter = owners[(last + 1) % owners.length];
  state.turn = null;
  state.phase = 'cutting';
}

const unsettled = (state: XiDachState): string[] =>
  state.order.filter((id) => !state.hands.get(id)!.result);

export function cutAndDeal(state: XiDachState, percent: number): void {
  state.deck = cutDeck(state.deck, percent);
  state.lastCutter = state.cutter;
  state.cutter = null;
  const seats = [...state.order.map((id) => state.hands.get(id)!), state.dealerHand!];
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
    for (const id of state.order) compareWithDealer(state, id);
    finish(state);
    return;
  }
  for (const id of state.order) {
    const hand = state.hands.get(id)!;
    if (!isBlackjack(hand.cards)) continue;
    hand.open = true;
    settle(hand, 'win', 2);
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
  const next = state.order.find((id) => {
    const hand = state.hands.get(id)!;
    return !hand.result && !hand.stood;
  });
  if (next) {
    state.turn = next;
    return;
  }
  state.phase = 'dealer';
  state.turn = DEALER_TURN;
}

// Tụ đang tới lượt, nếu nó là của người này.
export function turnHand(state: XiDachState): XdHand | null {
  if (!state.turn) return null;
  return state.turn === DEALER_TURN ? state.dealerHand : state.hands.get(state.turn)!;
}

const handOnTurn = (state: XiDachState, token: string): XdHand => {
  const hand = turnHand(state);
  if (hand?.owner !== token) throw new Error('Chưa tới lượt bạn');
  return hand;
};

// Kéo lá dưới cùng của xấp bài.
export function draw(state: XiDachState, token: string): void {
  const hand = handOnTurn(state, token);
  if (!canTakeMore(hand.cards)) throw new Error('Không rút thêm được nữa');
  hand.cards.push(state.deck.pop()!);
}

export function stand(state: XiDachState, token: string): void {
  const hand = handOnTurn(state, token);
  if (state.turn === DEALER_TURN) throw new Error('Cái bấm Xét để so bài');
  if (!oldEnough(hand.cards, PLAYER_MIN)) {
    throw new Error(`Chưa đủ ${PLAYER_MIN} điểm, phải rút thêm`);
  }
  hand.stood = true;
  advance(state);
}

export const dealerCanCheck = (state: XiDachState): boolean =>
  state.phase === 'dealer' && oldEnough(state.dealerHand!.cards, DEALER_MIN);

// Xét từng tụ hoặc xét hết. Đã xét là chốt, cái rút tiếp không đổi kết quả.
export function check(state: XiDachState, ids: readonly string[] | 'all'): void {
  if (!dealerCanCheck(state)) {
    throw new Error(`Cái phải đủ ${DEALER_MIN} điểm mới được xét`);
  }
  const waiting = unsettled(state);
  const chosen = ids === 'all' ? waiting : waiting.filter((id) => ids.includes(id));
  if (!chosen.length) throw new Error('Tụ này đã xét rồi');
  state.dealerHand!.open = true;
  for (const id of chosen) compareWithDealer(state, id);
  advance(state);
}

// Người đang tới lượt ngồi im: chưa đủ tuổi thì thua, đủ rồi thì coi như dằn.
export function skip(state: XiDachState): void {
  if (state.phase !== 'playing' || !state.turn) throw new Error('Không có ai để bỏ lượt');
  const hand = state.hands.get(state.turn)!;
  if (oldEnough(hand.cards, PLAYER_MIN)) hand.stood = true;
  else settle(hand, 'lose', 1, 'Bỏ lượt khi chưa đủ tuổi');
  advance(state);
}

// Rớt mạng quá lâu: các tụ của người đó huề, tụ đã quắc thì vẫn thua.
export function drop(state: XiDachState, token: string): void {
  if (!xdActive(state)) return;
  const own = state.order.filter((id) => state.hands.get(id)!.owner === token);
  if (!own.length) return;
  addDrop(state.board, token, state.hands.get(own[0])!.name);
  // Chưa chia bài thì rút khỏi ván, không tính gì.
  if (state.phase === 'cutting') {
    state.order = state.order.filter((id) => !own.includes(id));
    own.forEach((id) => state.hands.delete(id));
    state.bets.delete(token);
    if (!state.order.length) cancelDeal(state);
    else if (state.cutter === token) state.cutter = state.hands.get(state.order[0])!.owner;
    return;
  }
  for (const id of own) {
    const hand = state.hands.get(id)!;
    if (hand.result) continue;
    if (handKind(hand.cards) === 'quac') settle(hand, 'lose', 1);
    else settle(hand, 'push', 1, 'Rớt mạng');
  }
  advance(state);
}

// Cái rớt mạng quá lâu: hủy ván. Tụ đã xét thì giữ nguyên kết quả.
export function abort(state: XiDachState): void {
  if (!xdActive(state)) return;
  if (state.phase === 'cutting') {
    cancelDeal(state);
    return;
  }
  for (const id of unsettled(state)) settle(state.hands.get(id)!, 'push', 1, 'Hủy ván');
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
  recordRound(state);
}
