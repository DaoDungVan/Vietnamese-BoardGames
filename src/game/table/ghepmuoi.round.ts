// Diễn biến một ván Ghép Mười: cái chia -> cái bỏ lá mở màn -> xoay vòng ăn hoặc
// bốc rồi bỏ 1 lá -> ai đủ 4 cặp trước thì thắng. Không tính điểm.
import type { Card, GmLast, GmPhase, GmStep } from '../../shared/games';
import { GM_PAIRS_TO_WIN } from '../../shared/games';
import { arrange, isUseful, pairCount, sameCard } from '../../shared/pairs';
import type { Rng } from '../loto.logic';
import { addHistory, Board, createBoard } from './score';
import { shuffle } from './xidach.logic';

const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const HAND_SIZE = 7;

export interface GmHand {
  name: string;
  cards: Card[];
}

export interface GhepMuoiState {
  phase: GmPhase;
  round: number;
  // Lá cuối mảng được bốc trước.
  deck: Card[];
  table: Card[];
  // Khóa là token.
  hands: Map<string, GmHand>;
  // Thứ tự đi, cái đứng đầu.
  order: string[];
  turn: string | null;
  step: GmStep;
  winner: string | null;
  last: GmLast | null;
  board: Board;
}

export const createGhepMuoi = (): GhepMuoiState => ({
  phase: 'waiting',
  round: 1,
  deck: [],
  table: [],
  hands: new Map(),
  order: [],
  turn: null,
  step: 'pick',
  winner: null,
  last: null,
  board: createBoard(),
});

// Về màn chờ chia. Ván đã xong thì tăng số ván, ván hủy thì không.
export function newGmRound(state: GhepMuoiState): void {
  if (state.phase === 'done') state.round++;
  state.phase = 'waiting';
  state.deck = [];
  state.table = [];
  state.hands = new Map();
  state.order = [];
  state.turn = null;
  state.step = 'pick';
  state.winner = null;
  state.last = null;
}

// players: cái đứng đầu. Cái 8 lá, người khác 7 lá.
export function deal(
  state: GhepMuoiState,
  deck: Card[],
  players: { token: string; name: string }[],
): void {
  newGmRound(state);
  state.deck = [...deck];
  players.forEach(({ token, name }, i) => {
    const cards = state.deck.splice(-(i === 0 ? HAND_SIZE + 1 : HAND_SIZE));
    state.hands.set(token, { name, cards });
    state.order.push(token);
  });
  state.phase = 'playing';
  state.turn = players[0].token;
  state.step = 'discard';
  winIfComplete(state, players[0].token);
}

function winIfComplete(state: GhepMuoiState, token: string): boolean {
  const hand = state.hands.get(token)!;
  if (pairCount(hand.cards) < GM_PAIRS_TO_WIN) return false;
  state.phase = 'done';
  state.winner = token;
  state.turn = null;
  addHistory(state.board, {
    title: `Ván ${state.round}: ${hand.name} thắng`,
    detail: arrange(hand.cards)
      .pairs.map(([a, b]) => `${RANKS[a.rank]}+${RANKS[b.rank]}`)
      .join(' · '),
  });
  return true;
}

function turnOf(state: GhepMuoiState, token: string, step: GmStep): GmHand {
  if (state.phase !== 'playing' || state.turn !== token) throw new Error('Chưa tới lượt bạn');
  if (state.step !== step) {
    throw new Error(step === 'pick' ? 'Bạn phải bỏ 1 lá trước' : 'Bạn phải ăn hoặc bốc trước');
  }
  return state.hands.get(token)!;
}

export const hasUseful = (state: GhepMuoiState, cards: readonly Card[]): boolean =>
  state.table.some((card) => isUseful(cards, card));

function removeCard(cards: Card[], wanted: Card): Card {
  const at = cards.findIndex((card) => sameCard(card, wanted));
  if (at < 0) throw new Error('Không còn lá đó');
  return cards.splice(at, 1)[0];
}

function gain(state: GhepMuoiState, token: string, card: Card): void {
  state.hands.get(token)!.cards.push(card);
  if (!winIfComplete(state, token)) state.step = 'discard';
}

// Ăn một lá bất kỳ trên bàn, miễn là ghép được với lá lẻ của mình.
export function take(state: GhepMuoiState, token: string, wanted: Card): void {
  const hand = turnOf(state, token, 'pick');
  if (!state.table.some((card) => sameCard(card, wanted))) throw new Error('Không còn lá đó');
  if (!isUseful(hand.cards, wanted)) throw new Error('Lá này không ghép được với bài của bạn');
  const card = removeCard(state.table, wanted);
  state.last = { name: hand.name, action: 'take', card };
  gain(state, token, card);
}

// Chỉ được bốc khi trên bàn không có lá nào ghép được.
export function draw(state: GhepMuoiState, token: string, rng: Rng): void {
  const hand = turnOf(state, token, 'pick');
  if (hasUseful(state, hand.cards)) throw new Error('Trên bàn có lá ghép được, phải ăn lá đó');
  // Hết bài bốc thì xáo các lá trên bàn lại.
  if (!state.deck.length) {
    state.deck = shuffle(state.table, rng);
    state.table = [];
  }
  const card = state.deck.pop();
  if (!card) throw new Error('Hết bài để bốc');
  // Lá bốc là bí mật của người bốc.
  state.last = { name: hand.name, action: 'draw', card: null };
  gain(state, token, card);
}

function passTurn(state: GhepMuoiState): void {
  const at = state.order.indexOf(state.turn!);
  state.turn = state.order[(at + 1) % state.order.length];
  state.step = 'pick';
}

export function discard(state: GhepMuoiState, token: string, wanted: Card): void {
  const hand = turnOf(state, token, 'discard');
  const card = removeCard(hand.cards, wanted);
  state.table.push(card);
  state.last = { name: hand.name, action: 'discard', card };
  passTurn(state);
}

// Cái bỏ lượt người ngồi im. Đã ăn hay bốc rồi thì bỏ giùm một lá lẻ.
export function skip(state: GhepMuoiState): void {
  const token = state.turn;
  if (state.phase !== 'playing' || !token || token === state.order[0]) {
    throw new Error('Không có ai để bỏ lượt');
  }
  if (state.step === 'discard') {
    const { cards } = state.hands.get(token)!;
    discard(state, token, arrange(cards).singles[0] ?? cards[cards.length - 1]);
  } else passTurn(state);
}

// Người chơi rớt mạng quá lâu: bài của họ trộn lại vào bộ bốc, không lật ra.
export function drop(state: GhepMuoiState, token: string, rng: Rng): void {
  const hand = state.hands.get(token);
  if (state.phase !== 'playing' || !hand) return;
  if (state.turn === token) passTurn(state);
  state.deck = shuffle([...state.deck, ...hand.cards], rng);
  state.hands.delete(token);
  state.order = state.order.filter((other) => other !== token);
  // Chỉ còn mình cái thì hủy ván.
  if (state.order.length < 2) newGmRound(state);
}
