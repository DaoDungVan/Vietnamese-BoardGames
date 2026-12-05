// Diễn biến một ván Ghép Mười: cái chia -> cái bỏ lá mở màn -> xoay vòng ăn lá vừa
// bỏ hoặc bốc rồi bỏ 1 lá -> ai đủ 4 cặp trước thì thắng. Không tính điểm.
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
  // Lá trên cùng của bàn là lá người trước vừa bỏ, người tới lượt còn ăn được.
  fresh: boolean;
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
  fresh: false,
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
  state.fresh = false;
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

export const offerOf = (state: GhepMuoiState): Card | null =>
  state.fresh ? (state.table[state.table.length - 1] ?? null) : null;

function removeCard(cards: Card[], wanted: Card): Card {
  const at = cards.findIndex((card) => sameCard(card, wanted));
  if (at < 0) throw new Error('Không còn lá đó');
  return cards.splice(at, 1)[0];
}

function gain(state: GhepMuoiState, token: string, card: Card): void {
  state.hands.get(token)!.cards.push(card);
  if (!winIfComplete(state, token)) state.step = 'discard';
}

// Chỉ ăn được lá người trước vừa bỏ, và phải ghép được với lá lẻ của mình.
export function take(state: GhepMuoiState, token: string, wanted: Card): void {
  const hand = turnOf(state, token, 'pick');
  const offer = offerOf(state);
  if (!offer || !sameCard(offer, wanted)) throw new Error('Chỉ ăn được lá người trước vừa bỏ');
  if (!isUseful(hand.cards, offer)) throw new Error('Lá này không ghép được với bài của bạn');
  const card = state.table.pop()!;
  state.fresh = false;
  state.last = { name: hand.name, action: 'take', card };
  gain(state, token, card);
}

// Không muốn ăn lá vừa bỏ thì bốc.
export function draw(state: GhepMuoiState, token: string, rng: Rng): void {
  const hand = turnOf(state, token, 'pick');
  // Hết bài bốc thì xáo các lá trên bàn lại.
  if (!state.deck.length) {
    state.deck = shuffle(state.table, rng);
    state.table = [];
  }
  const card = state.deck.pop();
  if (!card) throw new Error('Hết bài để bốc');
  state.fresh = false;
  // Lá bốc là bí mật của người bốc.
  state.last = { name: hand.name, action: 'draw', card: null };
  gain(state, token, card);
}

function passTurn(state: GhepMuoiState): void {
  const at = state.order.indexOf(state.turn!);
  state.turn = state.order[(at + 1) % state.order.length];
  state.step = 'pick';
}

// Ai đã có 3 cặp mà lá vừa bỏ ghép thành cặp thứ 4 thì giành được dù chưa tới lượt.
// Nhiều người cùng chờ lá đó thì ai gần lượt nhất được.
function claim(state: GhepMuoiState, from: string, card: Card): boolean {
  const at = state.order.indexOf(from);
  const others = [...state.order.slice(at + 1), ...state.order.slice(0, at)];
  const winner = others.find(
    (token) => pairCount([...state.hands.get(token)!.cards, card]) >= GM_PAIRS_TO_WIN,
  );
  if (!winner) return false;
  const hand = state.hands.get(winner)!;
  hand.cards.push(state.table.pop()!);
  state.last = { name: hand.name, action: 'claim', card, from: state.hands.get(from)!.name };
  return winIfComplete(state, winner);
}

export function discard(state: GhepMuoiState, token: string, wanted: Card): void {
  const hand = turnOf(state, token, 'discard');
  const card = removeCard(hand.cards, wanted);
  state.table.push(card);
  state.last = { name: hand.name, action: 'discard', card };
  if (claim(state, token, card)) return;
  passTurn(state);
  state.fresh = true;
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
